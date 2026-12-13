import { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { Alert } from 'react-native';
import { t } from '../i18n';
import { AudioModule, useAudioRecorder, RecordingPresets, RecordingStatus } from 'expo-audio';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import { cleanupTransientAudioFile } from '../utils/recorderLifecycle';
import {
  createRecorderController,
  RecorderController,
  RecorderErrorCode,
  RecorderStopResult,
} from '../utils/recorderController';
import { appendDiagnostic } from '../services/diagnostics';

export interface UseRecorderOptions {
  autoStopOnSilence?: boolean; // Default: true (auto-stop after silence timeout)
  silenceTimeoutMs?: number; // Default: 1500ms
  silenceThresholdDb?: number; // Default: -45 dB
  maxDurationMs?: number; // Safety cap (default: 60000ms)
  onAutoStop?: (result: RecorderStopResult) => void;
  onError?: (error: { code: RecorderErrorCode; message: string }) => void;
}

export interface RecorderHook {
  isRecording: boolean;
  duration: number;
  hasSpoken: boolean;
  lastError: string | null;
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<RecorderStopResult>;
  cancelRecording: () => Promise<void>;
}

const RECORDER_PRESET_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
};

function translateRecorderError(code: RecorderErrorCode): string {
  switch (code) {
    case 'REC_PERMISSION_DENIED':
      return t('services.recorderMicDenied');
    case 'REC_AUDIO_MODE_FAILED':
      return t('services.recorderAudioModeFailed');
    case 'REC_PREPARE_FAILED':
      return t('services.recorderPrepareFailed');
    case 'REC_START_FAILED':
      return t('services.recorderStartFailed');
    case 'REC_STOP_FAILED':
      return t('services.recorderStopFailed');
    case 'REC_MEDIA_RESET':
      return t('services.recorderMediaReset');
    case 'REC_NATIVE_ERROR':
      return t('services.recorderNativeError');
    case 'REC_FILE_MISSING':
      return t('services.recorderFileMissing');
    case 'REC_FILE_EMPTY':
      return t('services.recorderFileEmpty');
    case 'REC_TOO_SHORT':
      return t('services.recorderTooShort');
  }
}

export function useRecorder(options?: UseRecorderOptions): RecorderHook {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [hasSpoken, setHasSpoken] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const recorderRef = useRef<any>(null);
  const onAutoStopRef = useRef(options?.onAutoStop);
  const onErrorRef = useRef(options?.onError);

  useEffect(() => {
    onAutoStopRef.current = options?.onAutoStop;
  }, [options?.onAutoStop]);

  useEffect(() => {
    onErrorRef.current = options?.onError;
  }, [options?.onError]);

  const controllerRef = useRef<RecorderController | null>(null);

  const autoStopOnSilence = options?.autoStopOnSilence;
  const silenceTimeoutMs = options?.silenceTimeoutMs;
  const silenceThresholdDb = options?.silenceThresholdDb;
  const maxDurationMs = options?.maxDurationMs;

  if (!controllerRef.current) {
    controllerRef.current = createRecorderController(
      {
        requestPermissions: () => AudioModule.requestRecordingPermissionsAsync(),
        setAudioMode: (opts) => AudioModule.setAudioModeAsync(opts),
        stopTts: async () => {
          try {
            await Speech.stop();
          } catch {
            // Non-blocking TTS stop
          }
        },
        getRecorder: () => recorderRef.current,
        getFileInfo: async (uri: string) => {
          const info = await FileSystem.getInfoAsync(uri);
          return {
            exists: Boolean(info?.exists),
            size: typeof (info as any)?.size === 'number' ? (info as any).size : undefined,
          };
        },
        deleteTransientFile: (uri: string) =>
          cleanupTransientAudioFile(uri, undefined, FileSystem.cacheDirectory),
        recordOptions: RECORDER_PRESET_OPTIONS,
        translateError: translateRecorderError,
        onStateChange: (next) => {
          setIsRecording(next.isRecording);
          setDuration(next.duration);
          setHasSpoken(next.hasSpoken);
          setLastError(next.lastError);
        },
        onAutoStop: (result) => {
          onAutoStopRef.current?.(result);
        },
        onError: ({ code, message }) => {
          if (code === 'REC_PERMISSION_DENIED') {
            Alert.alert(t('services.recorderMicTitle'), message);
          }
          onErrorRef.current?.({ code, message });
        },
        onHaptic: (kind) => {
          if (kind === 'start') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
          } else if (kind === 'success') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          } else if (kind === 'warning') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          } else {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          }
        },
        onDiagnostic: (event) => {
          appendDiagnostic({
            timestamp: event.timestamp,
            logicalCallCount: 0,
            httpAttemptCount: 0,
            retryCount: 0,
            model: 'expo-audio-recorder',
            status: event.errorCode ? 0 : 200,
            latencyMs: event.durationMs,
            cacheHit: false,
            errorCategory: event.errorCode,
            guardrailWarnings: [
              `session:${event.sessionId}`,
              `phase:${event.phase}`,
              event.stopReason ? `stop:${event.stopReason}` : '',
              event.vadState ? `vad:${event.vadState}` : '',
            ].filter(Boolean),
          });
        },
      },
      {
        autoStopOnSilence,
        silenceTimeoutMs,
        silenceThresholdDb,
        maxDurationMs,
      }
    );
  }

  const handleStatusUpdate = useCallback((status: RecordingStatus) => {
    void controllerRef.current?.handleStatusUpdate(status);
  }, []);

  const memoPreset = useMemo(() => RECORDER_PRESET_OPTIONS, []);
  const recorder = useAudioRecorder(memoPreset, handleStatusUpdate);
  recorderRef.current = recorder;

  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      controller?.unmount();
    };
  }, []);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (!controllerRef.current) return false;
    return controllerRef.current.startRecording();
  }, []);

  const stopRecording = useCallback(async (): Promise<RecorderStopResult> => {
    if (!controllerRef.current) {
      return {
        uri: null,
        durationMs: 0,
        hasSpoken: false,
        vadState: 'uncertain',
        stopReason: 'error',
        errorCode: 'REC_STOP_FAILED',
        errorMessage: t('services.recorderStopFailed'),
      };
    }
    return controllerRef.current.stopRecording();
  }, []);

  const cancelRecording = useCallback(async (): Promise<void> => {
    if (!controllerRef.current) return;
    await controllerRef.current.cancelRecording();
  }, []);

  return {
    isRecording,
    duration,
    hasSpoken,
    lastError,
    startRecording,
    stopRecording,
    cancelRecording,
  };
}
