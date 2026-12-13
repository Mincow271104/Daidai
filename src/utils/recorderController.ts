import {
  DEFAULT_MAX_RECORDING_DURATION_MS,
  createRecorderLifecycleState,
  markRecordingStarted,
  claimRecordingStop,
  markRecordingStopped,
  cleanupTransientAudioFile,
} from './recorderLifecycle';

export const DEFAULT_MIN_RECORDING_DURATION_MS = 500;
export const DEFAULT_SILENCE_TIMEOUT_MS = 1500;
export const DEFAULT_SILENCE_THRESHOLD_DB = -45;
export const DEFAULT_DISPLAY_TICK_MS = 250;
export const DEFAULT_VAD_POLL_MS = 120;
export const MIN_RELIABLE_METERING_SAMPLES = 3;

export type RecorderStopReason =
  | 'manual'
  | 'vad_silence'
  | 'max_duration'
  | 'native_finished'
  | 'error'
  | 'cancel'
  | 'unmount';

export type RecorderVadState = 'spoken' | 'silent' | 'uncertain';

export type RecorderErrorCode =
  | 'REC_PERMISSION_DENIED'
  | 'REC_AUDIO_MODE_FAILED'
  | 'REC_PREPARE_FAILED'
  | 'REC_START_FAILED'
  | 'REC_STOP_FAILED'
  | 'REC_MEDIA_RESET'
  | 'REC_NATIVE_ERROR'
  | 'REC_FILE_MISSING'
  | 'REC_FILE_EMPTY'
  | 'REC_TOO_SHORT';

export interface RecorderStopResult {
  uri: string | null;
  durationMs: number;
  nativeDurationMs?: number;
  fileSizeBytes?: number;
  hasSpoken: boolean;
  vadState: RecorderVadState;
  stopReason: RecorderStopReason;
  errorCode?: RecorderErrorCode;
  errorMessage?: string;
}

export interface RecorderStatusSnapshot {
  canRecord?: boolean;
  isRecording?: boolean;
  durationMillis?: number;
  metering?: number;
  mediaServicesDidReset?: boolean;
  hasError?: boolean;
  error?: string | null;
  isFinished?: boolean;
  url?: string | null;
}

export interface RecorderNativeInstance {
  readonly uri?: string | null;
  readonly isRecording?: boolean;
  prepareToRecordAsync: (options?: any) => Promise<void>;
  record: (options?: any) => any;
  stop: () => Promise<any>;
  getStatus: () => RecorderStatusSnapshot;
}

export interface RecorderDiagnosticEvent {
  timestamp: number;
  sessionId: string;
  phase: 'start' | 'stop' | 'error' | 'cancel' | 'unmount';
  stopReason?: RecorderStopReason;
  vadState?: RecorderVadState;
  errorCode?: RecorderErrorCode;
  durationMs: number;
  nativeDurationMs?: number;
  fileSizeBytes?: number;
  numericMeteringCount: number;
}

export interface RecorderControllerOptions {
  autoStopOnSilence?: boolean;
  silenceTimeoutMs?: number;
  silenceThresholdDb?: number;
  maxDurationMs?: number;
  minValidDurationMs?: number;
  displayTickMs?: number;
  vadPollMs?: number;
}

export interface RecorderAdapter {
  requestPermissions: () => Promise<{ granted: boolean }>;
  setAudioMode: (opts: { allowsRecording: boolean; playsInSilentMode: boolean }) => Promise<void>;
  stopTts?: () => Promise<void>;
  getRecorder: () => RecorderNativeInstance | null;
  getFileInfo: (uri: string) => Promise<{ exists: boolean; size?: number } | null>;
  deleteTransientFile?: (uri: string) => Promise<boolean>;
  recordOptions?: any;
  onStateChange?: (state: {
    isRecording: boolean;
    duration: number;
    hasSpoken: boolean;
    lastError: string | null;
  }) => void;
  onAutoStop?: (result: RecorderStopResult) => void | Promise<void>;
  onError?: (error: { code: RecorderErrorCode; message: string; sessionId: string }) => void;
  onHaptic?: (kind: 'start' | 'success' | 'warning' | 'error') => void;
  onDiagnostic?: (event: RecorderDiagnosticEvent) => void;
  translateError?: (code: RecorderErrorCode) => string;
  now?: () => number;
  setInterval?: typeof setInterval;
  clearInterval?: typeof clearInterval;
  setTimeout?: typeof setTimeout;
  clearTimeout?: typeof clearTimeout;
}

export interface RecorderController {
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<RecorderStopResult>;
  cancelRecording: () => Promise<void>;
  handleStatusUpdate: (status: RecorderStatusSnapshot) => Promise<void>;
  unmount: () => void;
  getState: () => {
    isRecording: boolean;
    duration: number;
    hasSpoken: boolean;
    lastError: string | null;
    sessionId: string;
  };
}

const FALLBACK_ERROR_MESSAGES: Record<RecorderErrorCode, string> = {
  REC_PERMISSION_DENIED: 'Microphone permission is required for recording.',
  REC_AUDIO_MODE_FAILED: 'Could not configure device audio session for recording.',
  REC_PREPARE_FAILED: 'Could not initialize the microphone recorder.',
  REC_START_FAILED: 'Recording failed to start natively. Please try again.',
  REC_STOP_FAILED: 'Could not stop the active recording cleanly.',
  REC_MEDIA_RESET: 'Audio services were interrupted by the system. Please try again.',
  REC_NATIVE_ERROR: 'The audio recorder encountered a system error.',
  REC_FILE_MISSING: 'No recorded audio file was captured.',
  REC_FILE_EMPTY: 'The recorded audio file is empty.',
  REC_TOO_SHORT: 'Recording was too short. Please speak for at least half a second.',
};

function isAlreadyPreparedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /already\s*prepared/i.test(msg);
}

/**
 * Shared framework-agnostic recording controller encapsulating:
 * - Permission, audio-mode, and TTS conflict coordination
 * - Strict native start verification (never fakes Recording=true when native failed)
 * - Accurate monotonic wall-clock timer + native duration cross-check
 * - Metered vs uncertain VAD discrimination
 * - Single-terminal-outcome locking and transient cache cleanup
 */
export function createRecorderController(
  adapter: RecorderAdapter,
  options?: RecorderControllerOptions
): RecorderController {
  const autoStopOnSilence = options?.autoStopOnSilence ?? true;
  const silenceTimeoutMs = options?.silenceTimeoutMs ?? DEFAULT_SILENCE_TIMEOUT_MS;
  const silenceThresholdDb = options?.silenceThresholdDb ?? DEFAULT_SILENCE_THRESHOLD_DB;
  const maxDurationMs = Math.max(1000, options?.maxDurationMs ?? DEFAULT_MAX_RECORDING_DURATION_MS);
  const minValidDurationMs = Math.max(100, options?.minValidDurationMs ?? DEFAULT_MIN_RECORDING_DURATION_MS);
  const displayTickMs = Math.max(50, options?.displayTickMs ?? DEFAULT_DISPLAY_TICK_MS);
  const vadPollMs = Math.max(50, options?.vadPollMs ?? DEFAULT_VAD_POLL_MS);

  const now = adapter.now ?? (() => Date.now());
  const scheduleInterval = adapter.setInterval ?? setInterval;
  const cancelInterval = adapter.clearInterval ?? clearInterval;
  const scheduleTimeout = adapter.setTimeout ?? setTimeout;
  const cancelTimeout = adapter.clearTimeout ?? clearTimeout;

  const lifecycle = createRecorderLifecycleState();
  let isStarting = false;
  let sessionCounter = 0;
  let currentSessionId = 'rec_0';
  let startTimeMs = 0;
  let hasSpoken = false;
  let lastVoiceTimeMs = 0;
  let numericMeteringCount = 0;
  let maxNativeDurationMs = 0;
  let inactivePollStreak = 0;

  let isRecording = false;
  let durationSec = 0;
  let lastError: string | null = null;

  let displayTimer: ReturnType<typeof setInterval> | null = null;
  let vadTimer: ReturnType<typeof setInterval> | null = null;
  let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;

  const translateErr = (code: RecorderErrorCode): string => {
    return adapter.translateError?.(code) || FALLBACK_ERROR_MESSAGES[code];
  };

  const emitState = () => {
    if (lifecycle.isUnmounted) return;
    adapter.onStateChange?.({
      isRecording,
      duration: durationSec,
      hasSpoken,
      lastError,
    });
  };

  const emitDiagnostic = (
    phase: RecorderDiagnosticEvent['phase'],
    extra: Partial<RecorderDiagnosticEvent> = {}
  ) => {
    adapter.onDiagnostic?.({
      timestamp: now(),
      sessionId: currentSessionId,
      phase,
      durationMs: extra.durationMs ?? (startTimeMs > 0 ? Math.max(0, now() - startTimeMs) : 0),
      numericMeteringCount,
      ...extra,
    });
  };

  const clearTimers = () => {
    if (displayTimer) {
      cancelInterval(displayTimer);
      displayTimer = null;
    }
    if (vadTimer) {
      cancelInterval(vadTimer);
      vadTimer = null;
    }
    if (maxDurationTimer) {
      cancelTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
  };

  const resetUiState = (nextError: string | null = null) => {
    isRecording = false;
    durationSec = 0;
    hasSpoken = false;
    lastError = nextError;
    emitState();
  };

  const restorePlaybackAudioMode = async () => {
    try {
      await adapter.setAudioMode({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Best effort audio mode restoration
    }
  };

  const cleanupUri = async (uri: string | null | undefined) => {
    if (!uri) return;
    if (adapter.deleteTransientFile) {
      try {
        await adapter.deleteTransientFile(uri);
      } catch {
        // ignore
      }
      return;
    }
    await cleanupTransientAudioFile(uri);
  };

  const safeGetStatus = (recorder: RecorderNativeInstance | null): RecorderStatusSnapshot | null => {
    if (!recorder) return null;
    try {
      return recorder.getStatus();
    } catch {
      return null;
    }
  };

  const failBeforeActiveStart = async (
    code: RecorderErrorCode,
    recorder: RecorderNativeInstance | null,
    restoreMode: boolean
  ): Promise<false> => {
    clearTimers();
    markRecordingStopped(lifecycle);
    const msg = translateErr(code);
    resetUiState(msg);
    if (recorder) {
      try {
        await recorder.stop();
      } catch {
        // ignore
      }
    }
    if (restoreMode) {
      await restorePlaybackAudioMode();
    }
    emitDiagnostic('error', { errorCode: code, durationMs: 0 });
    if (!lifecycle.isUnmounted) {
      adapter.onHaptic?.('error');
      adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
    }
    return false;
  };

  const computeVadState = (spokenFlag: boolean): RecorderVadState => {
    if (spokenFlag) return 'spoken';
    if (numericMeteringCount >= MIN_RELIABLE_METERING_SAMPLES) return 'silent';
    return 'uncertain';
  };

  const finalizeStop = async (
    reason: RecorderStopReason,
    options?: {
      overrideUri?: string | null;
      overrideErrorCode?: RecorderErrorCode;
      overrideErrorMessage?: string;
    }
  ): Promise<RecorderStopResult> => {
    clearTimers();
    const recorder = adapter.getRecorder();
    const preStopStatus = safeGetStatus(recorder);
    const preStopUri = preStopStatus?.url ?? recorder?.uri ?? null;
    const preStopDuration = typeof preStopStatus?.durationMillis === 'number' ? preStopStatus.durationMillis : 0;

    let stopRet: any = null;
    let stopError: unknown = null;
    if (recorder) {
      try {
        stopRet = await recorder.stop();
      } catch (err) {
        stopError = err;
      }
    }

    const wallDurationMs = startTimeMs > 0 ? Math.max(0, now() - startTimeMs) : 0;
    const stopDurationMs = typeof stopRet?.durationMillis === 'number' ? stopRet.durationMillis : 0;
    const nativeDurationMs = Math.max(maxNativeDurationMs, preStopDuration, stopDurationMs);
    const durationMs = Math.max(wallDurationMs, nativeDurationMs);

    const spokenFlag = hasSpoken;
    const vadState = computeVadState(spokenFlag);
    const finalUri = options?.overrideUri ?? stopRet?.url ?? preStopUri ?? recorder?.uri ?? null;

    markRecordingStopped(lifecycle);
    await restorePlaybackAudioMode();

    if (reason === 'cancel' || reason === 'unmount') {
      resetUiState(null);
      await cleanupUri(finalUri);
      emitDiagnostic(reason === 'cancel' ? 'cancel' : 'unmount', {
        stopReason: reason,
        vadState,
        durationMs,
        nativeDurationMs,
      });
      if (reason === 'cancel' && !lifecycle.isUnmounted) {
        adapter.onHaptic?.('warning');
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        hasSpoken: false,
        vadState: 'uncertain',
        stopReason: reason,
      };
    }

    if (options?.overrideErrorCode || stopError) {
      const code = options?.overrideErrorCode ?? 'REC_STOP_FAILED';
      const msg = options?.overrideErrorMessage || translateErr(code);
      resetUiState(msg);
      await cleanupUri(finalUri);
      emitDiagnostic('error', {
        stopReason: reason,
        vadState,
        errorCode: code,
        durationMs,
        nativeDurationMs,
      });
      if (!lifecycle.isUnmounted) {
        adapter.onHaptic?.('error');
        adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        hasSpoken: spokenFlag,
        vadState,
        stopReason: reason,
        errorCode: code,
        errorMessage: msg,
      };
    }

    if (!finalUri || !String(finalUri).trim()) {
      const code: RecorderErrorCode = 'REC_FILE_MISSING';
      const msg = translateErr(code);
      resetUiState(msg);
      emitDiagnostic('error', {
        stopReason: reason,
        vadState,
        errorCode: code,
        durationMs,
        nativeDurationMs,
      });
      if (!lifecycle.isUnmounted) {
        adapter.onHaptic?.('error');
        adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        hasSpoken: spokenFlag,
        vadState,
        stopReason: reason,
        errorCode: code,
        errorMessage: msg,
      };
    }

    let fileInfo: { exists: boolean; size?: number } | null = null;
    try {
      fileInfo = await adapter.getFileInfo(finalUri);
    } catch {
      fileInfo = null;
    }

    if (fileInfo && !fileInfo.exists) {
      const code: RecorderErrorCode = 'REC_FILE_MISSING';
      const msg = translateErr(code);
      resetUiState(msg);
      emitDiagnostic('error', {
        stopReason: reason,
        vadState,
        errorCode: code,
        durationMs,
        nativeDurationMs,
      });
      if (!lifecycle.isUnmounted) {
        adapter.onHaptic?.('error');
        adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        hasSpoken: spokenFlag,
        vadState,
        stopReason: reason,
        errorCode: code,
        errorMessage: msg,
      };
    }

    const fileSizeBytes = typeof fileInfo?.size === 'number' ? fileInfo.size : undefined;
    if (typeof fileSizeBytes === 'number' && fileSizeBytes <= 0) {
      const code: RecorderErrorCode = 'REC_FILE_EMPTY';
      const msg = translateErr(code);
      resetUiState(msg);
      await cleanupUri(finalUri);
      emitDiagnostic('error', {
        stopReason: reason,
        vadState,
        errorCode: code,
        durationMs,
        nativeDurationMs,
        fileSizeBytes: 0,
      });
      if (!lifecycle.isUnmounted) {
        adapter.onHaptic?.('error');
        adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        fileSizeBytes: 0,
        hasSpoken: spokenFlag,
        vadState,
        stopReason: reason,
        errorCode: code,
        errorMessage: msg,
      };
    }

    if (durationMs < minValidDurationMs) {
      const code: RecorderErrorCode = 'REC_TOO_SHORT';
      const msg = translateErr(code);
      resetUiState(msg);
      await cleanupUri(finalUri);
      emitDiagnostic('error', {
        stopReason: reason,
        vadState,
        errorCode: code,
        durationMs,
        nativeDurationMs,
        fileSizeBytes,
      });
      if (!lifecycle.isUnmounted) {
        adapter.onHaptic?.('warning');
        adapter.onError?.({ code, message: msg, sessionId: currentSessionId });
      }
      return {
        uri: null,
        durationMs,
        nativeDurationMs,
        fileSizeBytes,
        hasSpoken: spokenFlag,
        vadState,
        stopReason: reason,
        errorCode: code,
        errorMessage: msg,
      };
    }

    resetUiState(null);
    emitDiagnostic('stop', {
      stopReason: reason,
      vadState,
      durationMs,
      nativeDurationMs,
      fileSizeBytes,
    });
    if (!lifecycle.isUnmounted) {
      adapter.onHaptic?.('success');
    }

    return {
      uri: finalUri,
      durationMs,
      nativeDurationMs,
      fileSizeBytes,
      hasSpoken: spokenFlag,
      vadState,
      stopReason: reason,
    };
  };

  const startRecording = async (): Promise<boolean> => {
    if (lifecycle.isUnmounted || lifecycle.isActive || lifecycle.isStopping || isStarting) {
      return false;
    }

    isStarting = true;
    sessionCounter += 1;
    currentSessionId = `rec_${sessionCounter}`;
    lastError = null;

    const recorder = adapter.getRecorder();
    try {
      if (adapter.stopTts) {
        try {
          await adapter.stopTts();
        } catch {
          // Non-blocking TTS stop
        }
      }

      const perm = await adapter.requestPermissions();
      if (!perm?.granted) {
        return await failBeforeActiveStart('REC_PERMISSION_DENIED', null, false);
      }

      try {
        await adapter.setAudioMode({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      } catch {
        return await failBeforeActiveStart('REC_AUDIO_MODE_FAILED', null, false);
      }

      if (!recorder) {
        return await failBeforeActiveStart('REC_PREPARE_FAILED', null, true);
      }

      try {
        await recorder.prepareToRecordAsync(adapter.recordOptions);
      } catch (prepErr) {
        if (isAlreadyPreparedError(prepErr)) {
          try {
            await recorder.stop();
          } catch {
            // ignore stale stop
          }
          try {
            await recorder.prepareToRecordAsync(adapter.recordOptions);
          } catch {
            return await failBeforeActiveStart('REC_PREPARE_FAILED', recorder, true);
          }
        } else {
          return await failBeforeActiveStart('REC_PREPARE_FAILED', recorder, true);
        }
      }

      if (lifecycle.isUnmounted) {
        return await failBeforeActiveStart('REC_START_FAILED', recorder, true);
      }

      let recordReturn: any;
      try {
        // Invoke bare record() so iOS AudioRecorder runs guarded startRecording()
        // instead of record(forDuration:) which skips allowsRecording/prepared checks.
        recordReturn = recorder.record();
      } catch {
        return await failBeforeActiveStart('REC_START_FAILED', recorder, true);
      }

      const postStartStatus = safeGetStatus(recorder);
      const nativeStarted = Boolean(
        postStartStatus?.isRecording ||
          recorder.isRecording ||
          recordReturn?.isRecording
      );
      if (!nativeStarted) {
        return await failBeforeActiveStart('REC_START_FAILED', recorder, true);
      }

      clearTimers();
      startTimeMs = now();
      hasSpoken = false;
      lastVoiceTimeMs = 0;
      numericMeteringCount = 0;
      maxNativeDurationMs = typeof postStartStatus?.durationMillis === 'number' ? postStartStatus.durationMillis : 0;
      inactivePollStreak = 0;
      markRecordingStarted(lifecycle);

      isRecording = true;
      durationSec = 0;
      lastError = null;
      emitState();
      emitDiagnostic('start', { durationMs: 0 });
      adapter.onHaptic?.('start');

      displayTimer = scheduleInterval(() => {
        if (lifecycle.isUnmounted || !lifecycle.isActive || lifecycle.isStopping) return;
        const elapsedMs = Math.max(0, now() - startTimeMs);
        const status = safeGetStatus(adapter.getRecorder());
        if (typeof status?.durationMillis === 'number' && status.durationMillis > maxNativeDurationMs) {
          maxNativeDurationMs = status.durationMillis;
        }
        const effectiveMs = Math.max(elapsedMs, maxNativeDurationMs);
        const nextSec = Math.floor(effectiveMs / 1000);
        if (nextSec !== durationSec) {
          durationSec = nextSec;
          emitState();
        }
      }, displayTickMs);

      maxDurationTimer = scheduleTimeout(async () => {
        if (!claimRecordingStop(lifecycle)) return;
        const result = await finalizeStop('max_duration');
        if (!lifecycle.isUnmounted) {
          await adapter.onAutoStop?.(result);
        }
      }, maxDurationMs);

      if (autoStopOnSilence) {
        vadTimer = scheduleInterval(async () => {
          if (lifecycle.isUnmounted || !lifecycle.isActive || lifecycle.isStopping) return;
          const activeRecorder = adapter.getRecorder();
          const status = safeGetStatus(activeRecorder);
          if (!status) return;

          if (status.mediaServicesDidReset) {
            if (claimRecordingStop(lifecycle)) {
              const res = await finalizeStop('error', { overrideErrorCode: 'REC_MEDIA_RESET' });
              if (!lifecycle.isUnmounted) await adapter.onAutoStop?.(res);
            }
            return;
          }

          if (typeof status.durationMillis === 'number' && status.durationMillis > maxNativeDurationMs) {
            maxNativeDurationMs = status.durationMillis;
          }

          const currentlyRecording = Boolean(status.isRecording || activeRecorder?.isRecording);
          if (!currentlyRecording) {
            inactivePollStreak += 1;
            if (inactivePollStreak >= 3 && claimRecordingStop(lifecycle)) {
              const res = await finalizeStop('error', { overrideErrorCode: 'REC_NATIVE_ERROR' });
              if (!lifecycle.isUnmounted) await adapter.onAutoStop?.(res);
            }
            return;
          }
          inactivePollStreak = 0;

          if (typeof status.metering === 'number' && Number.isFinite(status.metering)) {
            numericMeteringCount += 1;
            if (status.metering > silenceThresholdDb) {
              const changed = !hasSpoken;
              hasSpoken = true;
              lastVoiceTimeMs = now();
              if (changed) emitState();
            } else if (hasSpoken && lastVoiceTimeMs > 0) {
              const silenceElapsed = now() - lastVoiceTimeMs;
              if (silenceElapsed >= silenceTimeoutMs && claimRecordingStop(lifecycle)) {
                const res = await finalizeStop('vad_silence');
                if (!lifecycle.isUnmounted) {
                  await adapter.onAutoStop?.(res);
                }
              }
            }
          }
        }, vadPollMs);
      }

      return true;
    } catch {
      return await failBeforeActiveStart('REC_START_FAILED', recorder, true);
    } finally {
      isStarting = false;
    }
  };

  const stopRecording = async (): Promise<RecorderStopResult> => {
    if (!claimRecordingStop(lifecycle)) {
      const code: RecorderErrorCode = lastError ? 'REC_NATIVE_ERROR' : 'REC_STOP_FAILED';
      const msg = lastError || translateErr(code);
      return {
        uri: null,
        durationMs: 0,
        hasSpoken: false,
        vadState: 'uncertain',
        stopReason: 'error',
        errorCode: code,
        errorMessage: msg,
      };
    }
    return await finalizeStop('manual');
  };

  const cancelRecording = async (): Promise<void> => {
    const claimed = claimRecordingStop(lifecycle);
    if (claimed || isRecording) {
      await finalizeStop('cancel');
      return;
    }
    clearTimers();
    resetUiState(null);
    await restorePlaybackAudioMode();
  };

  const handleStatusUpdate = async (status: RecorderStatusSnapshot): Promise<void> => {
    if (lifecycle.isUnmounted) return;
    if (status.mediaServicesDidReset || status.hasError) {
      const code: RecorderErrorCode = status.mediaServicesDidReset ? 'REC_MEDIA_RESET' : 'REC_NATIVE_ERROR';
      if (claimRecordingStop(lifecycle)) {
        const res = await finalizeStop('error', {
          overrideErrorCode: code,
          overrideErrorMessage: status.error ? translateErr(code) : undefined,
        });
        if (!lifecycle.isUnmounted) {
          await adapter.onAutoStop?.(res);
        }
      }
      return;
    }

    if (status.isFinished && claimRecordingStop(lifecycle)) {
      const res = await finalizeStop('native_finished', {
        overrideUri: status.url ?? undefined,
      });
      if (!lifecycle.isUnmounted) {
        await adapter.onAutoStop?.(res);
      }
    }
  };

  const unmount = () => {
    lifecycle.isUnmounted = true;
    clearTimers();
    if (claimRecordingStop(lifecycle)) {
      void finalizeStop('unmount');
    } else {
      void restorePlaybackAudioMode();
    }
  };

  return {
    startRecording,
    stopRecording,
    cancelRecording,
    handleStatusUpdate,
    unmount,
    getState: () => ({
      isRecording,
      duration: durationSec,
      hasSpoken,
      lastError,
      sessionId: currentSessionId,
    }),
  };
}
