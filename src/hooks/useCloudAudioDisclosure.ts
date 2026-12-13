import { useCallback, useRef, useState } from 'react';
import {
  getCloudAudioDisclosureAccepted,
  setCloudAudioDisclosureAccepted,
} from '../database/repository';

/**
 * Shared non-blocking pre-upload disclosure gate for Cloud audio recording.
 * Ensures users see Google Gemini Cloud audio handling details before their first
 * Cloud voice upload without duplicating modal/promise state across 5 screens.
 */
export function useCloudAudioDisclosure() {
  const [visible, setVisible] = useState(false);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const ensureCloudAudioDisclosure = useCallback(async (): Promise<boolean> => {
    try {
      const alreadyAccepted = await getCloudAudioDisclosureAccepted();
      if (alreadyAccepted) return true;
    } catch {
      // If reading fails, still present disclosure safely before upload
    }

    if (resolverRef.current) {
      return false;
    }

    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setVisible(true);
    });
  }, []);

  const handleAccept = useCallback(async () => {
    setVisible(false);
    try {
      await setCloudAudioDisclosureAccepted(true);
    } catch {
      // Allow current session even if preference write hits transient SQLite issue
    }
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(true);
  }, []);

  const handleCancel = useCallback(() => {
    setVisible(false);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(false);
  }, []);

  return {
    ensureCloudAudioDisclosure,
    disclosureVisible: visible,
    openDisclosureReview: () => setVisible(true),
    acceptDisclosure: handleAccept,
    cancelDisclosure: handleCancel,
  };
}
