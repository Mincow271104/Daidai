import { AppLanguage, LocaleSetResult } from '../i18n/types';

export interface SelectAppLanguageResult {
  ok: boolean;
  persisted: boolean;
  appLanguage: AppLanguage;
  error?: string;
  notificationSyncWarning?: string;
}

/**
 * Persists a user-selected App Language via localeStore and refreshes DaiDai-managed
 * smart notifications in the new language without re-requesting permissions or sending
 * unsolicited test notifications. If notification refresh fails, the persisted language
 * is preserved and a non-blocking warning is returned.
 */
export async function selectAppLanguageWithSync(deps: {
  next: AppLanguage;
  setAppLanguage: (next: AppLanguage) => Promise<LocaleSetResult>;
  syncNotifications: () => Promise<void>;
}): Promise<SelectAppLanguageResult> {
  const res = await deps.setAppLanguage(deps.next);
  if (!res.ok || !res.persisted) {
    return {
      ok: false,
      persisted: false,
      appLanguage: res.appLanguage,
      error: res.error,
    };
  }

  let notificationSyncWarning: string | undefined;
  try {
    await deps.syncNotifications();
  } catch (err: any) {
    notificationSyncWarning = err?.message
      ? String(err.message)
      : 'Notification refresh failed';
  }

  return {
    ok: true,
    persisted: true,
    appLanguage: res.appLanguage,
    notificationSyncWarning,
  };
}
