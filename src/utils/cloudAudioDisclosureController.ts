export interface CloudAudioDisclosureDeps {
  getAccepted: () => Promise<boolean>;
  setAccepted: (accepted: boolean) => Promise<void>;
  onVisibilityChange: (visible: boolean) => void;
}

export interface CloudAudioDisclosureController {
  ensureAccepted: () => Promise<boolean>;
  openReview: () => void;
  accept: () => Promise<void>;
  cancel: () => void;
  dispose: () => void;
  hasPendingPrompt: () => boolean;
}

/**
 * Framework-free state & promise lifecycle controller for Cloud Audio disclosure.
 * - Fails closed on storage read errors (shows modal).
 * - Deduplicates concurrent ensureAccepted() calls to a single pending modal.
 * - Keeps Settings review (openReview) isolated from start-recording promises.
 * - Resolves any pending promise as false on dispose/unmount.
 */
export function createCloudAudioDisclosureController(
  deps: CloudAudioDisclosureDeps
): CloudAudioDisclosureController {
  let disposed = false;
  let resolver: ((accepted: boolean) => void) | null = null;
  let pendingPromise: Promise<boolean> | null = null;

  const ensureAccepted = async (): Promise<boolean> => {
    if (disposed) return false;
    try {
      const alreadyAccepted = await deps.getAccepted();
      if (alreadyAccepted) return true;
    } catch {
      // Fail closed on storage read failure: present disclosure before recording/upload.
    }
    if (disposed) return false;
    if (pendingPromise) {
      return pendingPromise;
    }

    pendingPromise = new Promise<boolean>((resolve) => {
      resolver = resolve;
      deps.onVisibilityChange(true);
    });
    return pendingPromise;
  };

  const openReview = () => {
    if (disposed) return;
    deps.onVisibilityChange(true);
  };

  const accept = async () => {
    if (!disposed) {
      deps.onVisibilityChange(false);
    }
    try {
      await deps.setAccepted(true);
    } catch {
      // Allow current session if SQLite write transiently fails; next launch prompts again.
    }
    const resolve = resolver;
    resolver = null;
    pendingPromise = null;
    resolve?.(!disposed);
  };

  const cancel = () => {
    if (!disposed) {
      deps.onVisibilityChange(false);
    }
    const resolve = resolver;
    resolver = null;
    pendingPromise = null;
    resolve?.(false);
  };

  const dispose = () => {
    disposed = true;
    const resolve = resolver;
    resolver = null;
    pendingPromise = null;
    resolve?.(false);
  };

  return {
    ensureAccepted,
    openReview,
    accept,
    cancel,
    dispose,
    hasPendingPrompt: () => resolver !== null,
  };
}
