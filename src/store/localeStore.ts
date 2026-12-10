import { create } from 'zustand';
import { getSetting, setSetting } from '../database/repository';
import {
  AppLanguage,
  APP_LANGUAGE_SETTING_KEY,
  DEFAULT_APP_LANGUAGE,
  isSupportedAppLanguage,
  LocaleSetResult,
  resolveAppLanguage,
} from '../i18n/locale';
import { registerLocaleRuntime } from '../i18n/runtime';

interface LocaleStoreState {
  appLanguage: AppLanguage;
  hydrated: boolean;
  persisted: boolean;
  error: string | null;
  hydrate: (options?: { force?: boolean }) => Promise<AppLanguage>;
  setAppLanguage: (next: AppLanguage) => Promise<LocaleSetResult>;
  markDbInitFailure: (err?: unknown) => void;
  resetForTest: () => void;
}

let inFlightHydrate: Promise<AppLanguage> | null = null;
let mutationEpoch = 0;

export const useLocaleStore = create<LocaleStoreState>((set, get) => ({
  appLanguage: DEFAULT_APP_LANGUAGE,
  hydrated: false,
  persisted: false,
  error: null,

  hydrate: async (options) => {
    const force = Boolean(options?.force);
    if (get().hydrated && !force) {
      return get().appLanguage;
    }
    if (inFlightHydrate && !force) {
      return inFlightHydrate;
    }

    const startEpoch = mutationEpoch;
    const runPromise = (async (): Promise<AppLanguage> => {
      try {
        const raw = await getSetting(APP_LANGUAGE_SETTING_KEY);
        // If a concurrent explicit setAppLanguage succeeded while reading, keep the newer choice
        if (mutationEpoch !== startEpoch) {
          set({ hydrated: true });
          return get().appLanguage;
        }
        const valid = isSupportedAppLanguage(raw);
        const resolved = resolveAppLanguage(raw);
        set({
          appLanguage: resolved,
          hydrated: true,
          persisted: valid,
          error: null,
        });
        return resolved;
      } catch (err: any) {
        const msg = err?.message ? String(err.message) : 'Failed to hydrate app language';
        console.warn('[LocaleStore] Hydration fallback to vi:', msg);
        if (mutationEpoch !== startEpoch) {
          set({ hydrated: true });
          return get().appLanguage;
        }
        set({
          appLanguage: DEFAULT_APP_LANGUAGE,
          hydrated: true,
          persisted: false,
          error: msg,
        });
        return DEFAULT_APP_LANGUAGE;
      }
    })();

    inFlightHydrate = runPromise;
    return runPromise.finally(() => {
      if (inFlightHydrate === runPromise) {
        inFlightHydrate = null;
      }
    });
  },

  setAppLanguage: async (next) => {
    if (!isSupportedAppLanguage(next)) {
      const msg = `Unsupported app language: ${String(next)}`;
      set({ error: msg });
      return {
        ok: false,
        appLanguage: get().appLanguage,
        persisted: false,
        error: msg,
      };
    }

    const current = get();
    if (current.appLanguage === next && current.persisted && !current.error) {
      return {
        ok: true,
        appLanguage: next,
        persisted: true,
      };
    }

    mutationEpoch += 1;
    try {
      await setSetting(APP_LANGUAGE_SETTING_KEY, next);
      set({
        appLanguage: next,
        hydrated: true,
        persisted: true,
        error: null,
      });
      return {
        ok: true,
        appLanguage: next,
        persisted: true,
      };
    } catch (err: any) {
      const msg = err?.message ? String(err.message) : 'Failed to persist app language';
      console.warn('[LocaleStore] Failed to persist app language:', msg);
      set({
        persisted: false,
        error: msg,
      });
      return {
        ok: false,
        appLanguage: get().appLanguage,
        persisted: false,
        error: msg,
      };
    }
  },

  markDbInitFailure: (err) => {
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === 'string' && err
          ? err
          : 'Database initialization failed';
    console.warn('[LocaleStore] Database init failed, using in-memory vi:', msg);
    mutationEpoch += 1;
    set({
      appLanguage: DEFAULT_APP_LANGUAGE,
      hydrated: true,
      persisted: false,
      error: msg,
    });
  },

  resetForTest: () => {
    inFlightHydrate = null;
    mutationEpoch = 0;
    set({
      appLanguage: DEFAULT_APP_LANGUAGE,
      hydrated: false,
      persisted: false,
      error: null,
    });
  },
}));

export function getAppLanguage(): AppLanguage {
  return useLocaleStore.getState().appLanguage;
}

registerLocaleRuntime(
  () => useLocaleStore.getState().appLanguage,
  () => useLocaleStore((s) => s.appLanguage)
);
