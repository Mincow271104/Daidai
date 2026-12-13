import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCloudAudioDisclosureAccepted,
  setCloudAudioDisclosureAccepted,
} from '../database/repository';
import {
  createCloudAudioDisclosureController,
  CloudAudioDisclosureController,
} from '../utils/cloudAudioDisclosureController';

/**
 * Shared non-blocking pre-upload disclosure gate for Cloud audio recording.
 * Ensures users acknowledge the current versioned Cloud audio terms notice
 * before their first voice upload, with unmount-safe promise cleanup.
 */
export function useCloudAudioDisclosure() {
  const [visible, setVisible] = useState(false);
  const controllerRef = useRef<CloudAudioDisclosureController | null>(null);

  if (!controllerRef.current) {
    controllerRef.current = createCloudAudioDisclosureController({
      getAccepted: () => getCloudAudioDisclosureAccepted(),
      setAccepted: (accepted) => setCloudAudioDisclosureAccepted(accepted),
      onVisibilityChange: (next) => setVisible(next),
    });
  }

  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      controller?.dispose();
    };
  }, []);

  const ensureCloudAudioDisclosure = useCallback(async (): Promise<boolean> => {
    return controllerRef.current ? controllerRef.current.ensureAccepted() : false;
  }, []);

  const openDisclosureReview = useCallback(() => {
    controllerRef.current?.openReview();
  }, []);

  const acceptDisclosure = useCallback(async () => {
    if (controllerRef.current) {
      await controllerRef.current.accept();
    }
  }, []);

  const cancelDisclosure = useCallback(() => {
    controllerRef.current?.cancel();
  }, []);

  return {
    ensureCloudAudioDisclosure,
    disclosureVisible: visible,
    openDisclosureReview,
    acceptDisclosure,
    cancelDisclosure,
  };
}
