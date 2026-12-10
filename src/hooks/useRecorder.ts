import { useRef, useState, useCallback, useEffect } from 'react';
import { Alert } from 'react-native';
import { AudioModule, useAudioRecorder, RecordingPresets, RecordingStatus } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import {
  DEFAULT_MAX_RECORDING_DURATION_MS,
  createRecorderLifecycleState,
  markRecordingStarted,
  claimRecordingStop,
  markRecordingStopped,
} from '../utils/recorderLifecycle';

export interface UseRecorderOptions {
  autoStopOnSilence?: boolean; // Mặc định: true (tự dừng sau 1.5s im lặng)
  silenceTimeoutMs?: number; // Mặc định: 1500ms
  silenceThresholdDb?: number; // Ngưỡng âm thanh phát hiện tiếng nói (dB), mặc định: -38 dB
  maxDurationMs?: number; // Giới hạn thời lượng ghi âm an toàn (mặc định: 60000ms)
  onAutoStop?: (result: { uri: string | null; durationMs: number; hasSpoken: boolean }) => void;
}

export interface RecorderHook {
  isRecording: boolean;
  duration: number;
  hasSpoken: boolean;
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<{ uri: string | null; durationMs: number; hasSpoken: boolean }>;
  cancelRecording: () => Promise<void>;
}

export function useRecorder(options?: UseRecorderOptions): RecorderHook {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [hasSpoken, setHasSpoken] = useState(false);

  const lifecycleRef = useRef(createRecorderLifecycleState());
  const recorderRef = useRef<any>(null);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const maxDurationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSpokenRef = useRef<boolean>(false);
  const lastVoiceTimeRef = useRef<number>(0);

  const autoStopOnSilence = options?.autoStopOnSilence ?? true;
  const silenceTimeoutMs = options?.silenceTimeoutMs ?? 1500;
  const silenceThresholdDb = options?.silenceThresholdDb ?? -38;
  const maxDurationMs = Math.max(1000, options?.maxDurationMs ?? DEFAULT_MAX_RECORDING_DURATION_MS);

  const onAutoStopRef = useRef(options?.onAutoStop);
  useEffect(() => {
    onAutoStopRef.current = options?.onAutoStop;
  }, [options?.onAutoStop]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (silenceIntervalRef.current) {
      clearInterval(silenceIntervalRef.current);
      silenceIntervalRef.current = null;
    }
    if (maxDurationTimerRef.current) {
      clearTimeout(maxDurationTimerRef.current);
      maxDurationTimerRef.current = null;
    }
  }, []);

  const safeResetState = useCallback(() => {
    if (lifecycleRef.current.isUnmounted) return;
    setIsRecording(false);
    setDuration(0);
    setHasSpoken(false);
  }, []);

  const stopRecordingInternal = useCallback(async (): Promise<{ uri: string | null; durationMs: number; hasSpoken: boolean }> => {
    clearTimers();
    try {
      await recorderRef.current?.stop();
      const uri = recorderRef.current?.uri ?? null;
      const durationMs = Date.now() - startTimeRef.current;
      const spoken = hasSpokenRef.current;
      hasSpokenRef.current = false;
      markRecordingStopped(lifecycleRef.current);
      safeResetState();

      try {
        await AudioModule.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        // ignore
      }

      if (!lifecycleRef.current.isUnmounted) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      return { uri, durationMs, hasSpoken: spoken };
    } catch (err) {
      console.error('Recorder stop error:', err);
      hasSpokenRef.current = false;
      markRecordingStopped(lifecycleRef.current);
      safeResetState();
      try {
        await AudioModule.setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch {
        // ignore
      }
      return { uri: null, durationMs: 0, hasSpoken: false };
    }
  }, [clearTimers, safeResetState]);

  const handleStatusUpdate = useCallback(
    (status: RecordingStatus) => {
      if (lifecycleRef.current.isUnmounted) return;
      if (status.mediaServicesDidReset || status.hasError) {
        if (claimRecordingStop(lifecycleRef.current)) {
          clearTimers();
          hasSpokenRef.current = false;
          markRecordingStopped(lifecycleRef.current);
          safeResetState();
          AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        }
        return;
      }
      if (status.isFinished && claimRecordingStop(lifecycleRef.current)) {
        clearTimers();
        const durationMs = Date.now() - startTimeRef.current;
        const spoken = hasSpokenRef.current;
        hasSpokenRef.current = false;
        markRecordingStopped(lifecycleRef.current);
        safeResetState();
        AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        if (onAutoStopRef.current) {
          onAutoStopRef.current({ uri: status.url ?? recorderRef.current?.uri ?? null, durationMs, hasSpoken: spoken });
        }
      }
    },
    [clearTimers, safeResetState]
  );

  // Cấu hình ghi âm chuẩn HIGH_QUALITY chính thức của Expo Audio (44.1kHz, 128kbps AAC M4A)
  const recorder = useAudioRecorder(
    {
      ...RecordingPresets.HIGH_QUALITY,
      isMeteringEnabled: true,
    },
    handleStatusUpdate
  );
  recorderRef.current = recorder;

  useEffect(() => {
    const lifecycle = lifecycleRef.current;
    lifecycle.isUnmounted = false;
    return () => {
      lifecycle.isUnmounted = true;
      clearTimers();
      if (claimRecordingStop(lifecycle)) {
        markRecordingStopped(lifecycle);
        Promise.resolve()
          .then(() => recorder.stop())
          .catch(() => {})
          .finally(() => {
            AudioModule.setAudioModeAsync({
              allowsRecording: false,
              playsInSilentMode: true,
            }).catch(() => {});
          });
      }
    };
  }, [clearTimers, recorder]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (lifecycleRef.current.isActive || lifecycleRef.current.isStopping) return false;
    try {
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Quyền Microphone',
          'Vui lòng cấp quyền truy cập Microphone trong Cài đặt thiết bị để sử dụng tính năng ghi âm giọng nói.'
        );
        return false;
      }

      await AudioModule.setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      try {
        await recorder.prepareToRecordAsync();
      } catch (prepErr) {
        console.warn('prepareToRecordAsync info:', prepErr);
      }
      recorder.record({ forDuration: Math.max(1, Math.ceil(maxDurationMs / 1000)) });

      const now = Date.now();
      startTimeRef.current = now;
      hasSpokenRef.current = false;
      lastVoiceTimeRef.current = 0;
      markRecordingStarted(lifecycleRef.current);

      if (!lifecycleRef.current.isUnmounted) {
        setIsRecording(true);
        setDuration(0);
        setHasSpoken(false);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }

      clearTimers();

      timerRef.current = setInterval(() => {
        if (!lifecycleRef.current.isUnmounted) {
          setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
        }
      }, 1000);

      // JS safety guard for max recording duration (converges idempotently with native forDuration)
      maxDurationTimerRef.current = setTimeout(async () => {
        if (!claimRecordingStop(lifecycleRef.current)) return;
        const result = await stopRecordingInternal();
        if (!lifecycleRef.current.isUnmounted && onAutoStopRef.current) {
          onAutoStopRef.current(result);
        }
      }, maxDurationMs);

      if (autoStopOnSilence) {
        silenceIntervalRef.current = setInterval(async () => {
          if (!lifecycleRef.current.isActive || lifecycleRef.current.isStopping) return;
          try {
            const status = recorder.getStatus();
            if (!status.isRecording) return;

            const metering = status.metering;
            if (typeof metering === 'number') {
              if (metering > silenceThresholdDb) {
                if (!hasSpokenRef.current) {
                  hasSpokenRef.current = true;
                  if (!lifecycleRef.current.isUnmounted) setHasSpoken(true);
                }
                lastVoiceTimeRef.current = Date.now();
              } else if (hasSpokenRef.current) {
                const silenceElapsed = Date.now() - lastVoiceTimeRef.current;
                if (silenceElapsed >= silenceTimeoutMs && claimRecordingStop(lifecycleRef.current)) {
                  clearTimers();
                  const result = await stopRecordingInternal();
                  if (!lifecycleRef.current.isUnmounted && onAutoStopRef.current) {
                    onAutoStopRef.current(result);
                  }
                }
              }
            }
          } catch {
            // bỏ qua
          }
        }, 120);
      }

      return true;
    } catch (err) {
      console.error('Recorder start error:', err);
      clearTimers();
      hasSpokenRef.current = false;
      markRecordingStopped(lifecycleRef.current);
      safeResetState();
      AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      return false;
    }
  }, [
    recorder,
    clearTimers,
    autoStopOnSilence,
    silenceThresholdDb,
    silenceTimeoutMs,
    maxDurationMs,
    stopRecordingInternal,
    safeResetState,
  ]);

  const stopRecording = useCallback(async (): Promise<{ uri: string | null; durationMs: number; hasSpoken: boolean }> => {
    if (!claimRecordingStop(lifecycleRef.current)) {
      return { uri: null, durationMs: 0, hasSpoken: false };
    }
    return await stopRecordingInternal();
  }, [stopRecordingInternal]);

  const cancelRecording = useCallback(async () => {
    const claimed = claimRecordingStop(lifecycleRef.current);
    clearTimers();
    hasSpokenRef.current = false;

    try {
      if (claimed || isRecording) {
        await recorder.stop();
      }
    } catch {
      // ignore
    }
    markRecordingStopped(lifecycleRef.current);
    safeResetState();
    try {
      await AudioModule.setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // ignore
    }
    if (!lifecycleRef.current.isUnmounted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  }, [clearTimers, isRecording, recorder, safeResetState]);

  return {
    isRecording,
    duration,
    hasSpoken,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
