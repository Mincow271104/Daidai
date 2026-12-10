export const DEFAULT_MAX_RECORDING_DURATION_MS = 60_000;

export interface RecorderLifecycleState {
  isActive: boolean;
  isStopping: boolean;
  isUnmounted: boolean;
  stopClaimed: boolean;
}

export function createRecorderLifecycleState(): RecorderLifecycleState {
  return {
    isActive: false,
    isStopping: false,
    isUnmounted: false,
    stopClaimed: false,
  };
}

export function markRecordingStarted(state: RecorderLifecycleState): void {
  state.isActive = true;
  state.isStopping = false;
  state.stopClaimed = false;
}

/**
 * Atomically claim the single stop transition for an active recording.
 * Ensures manual stop, cancel, VAD auto-stop, max-duration cap, and unmount/error
 * paths converge at-most-once per recording session.
 */
export function claimRecordingStop(state: RecorderLifecycleState): boolean {
  if (!state.isActive || state.isStopping || state.stopClaimed) {
    return false;
  }
  state.isStopping = true;
  state.stopClaimed = true;
  return true;
}

export function markRecordingStopped(state: RecorderLifecycleState): void {
  state.isActive = false;
  state.isStopping = false;
}

/**
 * Returns true only for temporary audio files inside the app cache directory.
 * Never returns true for persistent documentDirectory files or arbitrary URIs.
 */
export function isTransientCacheAudioUri(
  uri: string | null | undefined,
  cacheDirectory?: string | null
): boolean {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().includes('/documents/') || trimmed.toLowerCase().includes('\\documents\\')) {
    return false;
  }
  if (cacheDirectory && cacheDirectory.trim()) {
    const normUri = trimmed.replace(/\\/g, '/');
    const normCache = cacheDirectory.trim().replace(/\\/g, '/');
    return normUri.startsWith(normCache);
  }
  const normUri = trimmed.replace(/\\/g, '/').toLowerCase();
  return normUri.includes('/cache/') || normUri.includes('/exponentexperience') || normUri.endsWith('.m4a') && normUri.includes('cache');
}

/**
 * Idempotently delete a transient cache audio file after STT completes.
 * Leaves persistent documentDirectory files and external URIs untouched.
 */
export async function cleanupTransientAudioFile(
  uri: string | null | undefined,
  deleteFileFn?: (targetUri: string) => Promise<void>,
  cacheDirectory?: string | null
): Promise<boolean> {
  if (!isTransientCacheAudioUri(uri, cacheDirectory)) {
    return false;
  }
  try {
    if (deleteFileFn) {
      await deleteFileFn(uri!);
    } else {
      const FileSystem = require('expo-file-system/legacy');
      await FileSystem.deleteAsync(uri!, { idempotent: true });
    }
    return true;
  } catch {
    return false;
  }
}
