import {
  AppLanguage,
  DEFAULT_APP_LANGUAGE,
  isSupportedAppLanguage,
} from '../i18n/locale';

export interface BackupRestoreResult {
  cancelled?: boolean;
  summary?: {
    inserted: number;
    overwrittenSettings: number;
    skippedDuplicate: number;
    preservedConflict: number;
    skippedOrphan: number;
  };
}

export interface PostRestoreLocaleResult {
  localeSynced: boolean;
  localeError: string | null;
  effectiveAppLanguage: AppLanguage;
}

export interface RestoreAlertPresentation {
  title: string;
  message: string;
  isLocaleWarning: boolean;
}

/**
 * Pure presentation helper for the final backup-restore result alert.
 * Ensures partial-success warnings report the actual effective fallback language
 * without exposing raw SQLite errors or stack traces.
 */
export function formatBackupRestoreAlert(
  summary: NonNullable<BackupRestoreResult['summary']>,
  localeResult?: PostRestoreLocaleResult
): RestoreAlertPresentation {
  const summaryLine = `Đã thêm: ${summary.inserted} | Cập nhật cài đặt: ${summary.overwrittenSettings} | Bỏ qua trùng lặp: ${summary.skippedDuplicate} | Giữ tiến độ FSRS hiện tại: ${summary.preservedConflict} | Bỏ qua mồ côi: ${summary.skippedOrphan}`;
  if (localeResult && !localeResult.localeSynced) {
    const langLabel =
      localeResult.effectiveAppLanguage === 'en' ? 'English' : 'Tiếng Việt';
    return {
      title: 'Khôi phục dữ liệu hoàn tất (chưa đồng bộ ngôn ngữ)',
      message:
        `Đã khôi phục dữ liệu, nhưng chưa đồng bộ được ngôn ngữ ứng dụng.\n` +
        `Ứng dụng hiện đang dùng ${langLabel} làm ngôn ngữ dự phòng. Bạn có thể thử khởi động lại hoặc khôi phục lại sau.\n\n` +
        summaryLine,
      isLocaleWarning: true,
    };
  }
  return {
    title: 'Khôi phục thành công',
    message: summaryLine,
    isLocaleWarning: false,
  };
}

/**
 * Awaited post-restore UI flow:
 * 1. Runs pickAndRestore().
 * 2. On non-cancelled restore, awaits loadData() and onBackupRestored() BEFORE reporting success.
 * 3. Propagates PostRestoreLocaleResult (if returned) to onSuccess().
 */
export async function runBackupRestoreWithSync(deps: {
  pickAndRestore: () => Promise<BackupRestoreResult>;
  loadData: () => Promise<void>;
  onBackupRestored?: () =>
    | void
    | PostRestoreLocaleResult
    | Promise<void | PostRestoreLocaleResult>;
  onSuccess: (
    summary: NonNullable<BackupRestoreResult['summary']>,
    localeResult?: PostRestoreLocaleResult
  ) => void;
}): Promise<BackupRestoreResult> {
  const res = await deps.pickAndRestore();
  if (res.cancelled || !res.summary) {
    return res;
  }
  await deps.loadData();
  const localeResult = deps.onBackupRestored
    ? (await deps.onBackupRestored()) ?? undefined
    : undefined;
  deps.onSuccess(res.summary, localeResult);
  return res;
}

/**
 * Awaited QuestScreen post-restore synchronization:
 * Starts Vocabulary/Stats/Counts/Field refreshes concurrently with forced localeStore hydration,
 * awaits all of them, and returns honest locale sync status + effective fallback language.
 */
export async function runQuestPostRestoreSync(deps: {
  loadVocabulary: () => Promise<unknown>;
  loadStats: () => Promise<unknown>;
  refreshCounts: () => Promise<unknown>;
  loadFieldStore: () => Promise<unknown>;
  forceHydrateLocale: () => Promise<unknown>;
  getLocaleError: () => string | null;
  getEffectiveAppLanguage?: () => AppLanguage;
  syncNotifications: () => Promise<unknown>;
  onLocaleWarning?: (errorMsg: string) => void;
}): Promise<PostRestoreLocaleResult> {
  let localeError: string | null = null;
  let effectiveAppLanguage: AppLanguage = deps.getEffectiveAppLanguage
    ? deps.getEffectiveAppLanguage()
    : DEFAULT_APP_LANGUAGE;

  const [, , , , localeSettled] = await Promise.allSettled([
    deps.loadVocabulary(),
    deps.loadStats(),
    deps.refreshCounts(),
    deps.loadFieldStore(),
    (async () => {
      await deps.forceHydrateLocale();
      return deps.getLocaleError();
    })(),
  ]);

  if (localeSettled.status === 'rejected') {
    const err: any = localeSettled.reason;
    localeError = err?.message ? String(err.message) : 'Locale sync failed';
  } else {
    localeError = localeSettled.value ?? deps.getLocaleError();
  }

  if (deps.getEffectiveAppLanguage) {
    const actual = deps.getEffectiveAppLanguage();
    if (isSupportedAppLanguage(actual)) {
      effectiveAppLanguage = actual;
    }
  }

  if (localeError && deps.onLocaleWarning) {
    deps.onLocaleWarning(localeError);
  }

  try {
    await deps.syncNotifications();
  } catch {
    // non-blocking notification sync
  }

  return {
    localeSynced: !localeError,
    localeError,
    effectiveAppLanguage,
  };
}
