import { translate } from '../i18n';
import { AppLanguage, LocaleSetResult } from '../i18n/types';
import { SmartNotificationSyncResult, SmartNotificationType } from '../services/notifications';

export interface SelectAppLanguageResult {
  ok: boolean;
  persisted: boolean;
  appLanguage: AppLanguage;
  error?: string;
  notificationSyncWarning?: string;
  failedNotificationTypes?: SmartNotificationType[];
}

/**
 * Persists a user-selected App Language via localeStore and refreshes DaiDai-managed
 * smart notifications in the new language without re-requesting permissions or sending
 * unsolicited test notifications. If notification refresh fails (partially or totally),
 * the persisted language is preserved and a non-blocking warning is returned.
 */
export async function selectAppLanguageWithSync(deps: {
  next: AppLanguage;
  setAppLanguage: (next: AppLanguage) => Promise<LocaleSetResult>;
  syncNotifications: () => Promise<void | SmartNotificationSyncResult>;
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
  let failedNotificationTypes: SmartNotificationType[] | undefined;
  try {
    const syncRes = await deps.syncNotifications();
    if (syncRes && typeof syncRes === 'object' && syncRes.ok === false) {
      failedNotificationTypes = [...syncRes.failedTypes];
      notificationSyncWarning =
        syncRes.failedTypes.length > 0
          ? `Failed notification types: ${syncRes.failedTypes.join(', ')}`
          : 'Notification refresh failed';
    }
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
    failedNotificationTypes,
  };
}

/**
 * Resolves the user-facing alert (if any) in the effective newly selected App Language,
 * avoiding stale React render-closure translations after a language switch.
 */
export function getLanguageChangeAlert(
  res: SelectAppLanguageResult
): { title: string; message: string } | null {
  if (!res.ok || !res.persisted) {
    return {
      title: translate(res.appLanguage, 'settings.langSaveFailedTitle'),
      message: translate(res.appLanguage, 'settings.langSaveFailedMessage'),
    };
  }
  if (res.notificationSyncWarning) {
    return {
      title: translate(res.appLanguage, 'settings.langNotifWarnTitle'),
      message: translate(res.appLanguage, 'settings.langNotifWarnMessage'),
    };
  }
  return null;
}
