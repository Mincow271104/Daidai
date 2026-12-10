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

/**
 * Awaited post-restore UI flow:
 * 1. Runs pickAndRestore().
 * 2. On non-cancelled restore, awaits loadData() and onBackupRestored() BEFORE reporting success.
 */
export async function runBackupRestoreWithSync(deps: {
  pickAndRestore: () => Promise<BackupRestoreResult>;
  loadData: () => Promise<void>;
  onBackupRestored?: () => void | Promise<void>;
  onSuccess: (summary: NonNullable<BackupRestoreResult['summary']>) => void;
}): Promise<BackupRestoreResult> {
  const res = await deps.pickAndRestore();
  if (res.cancelled || !res.summary) {
    return res;
  }
  await deps.loadData();
  if (deps.onBackupRestored) {
    await deps.onBackupRestored();
  }
  deps.onSuccess(res.summary);
  return res;
}

/**
 * Awaited QuestScreen post-restore synchronization:
 * Forces localeStore hydration from restored SQLite settings and reports honest sync status.
 */
export async function runQuestPostRestoreSync(deps: {
  loadVocabulary: () => Promise<unknown>;
  loadStats: () => Promise<unknown>;
  refreshCounts: () => Promise<unknown>;
  loadFieldStore: () => Promise<unknown>;
  forceHydrateLocale: () => Promise<unknown>;
  getLocaleError: () => string | null;
  syncNotifications: () => Promise<unknown>;
  onLocaleWarning?: (errorMsg: string) => void;
}): Promise<{ localeSynced: boolean; localeError: string | null }> {
  await Promise.allSettled([
    deps.loadVocabulary(),
    deps.loadStats(),
    deps.refreshCounts(),
    deps.loadFieldStore(),
  ]);

  let localeError: string | null = null;
  try {
    await deps.forceHydrateLocale();
    localeError = deps.getLocaleError();
  } catch (err: any) {
    localeError = err?.message ? String(err.message) : 'Locale sync failed';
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
  };
}
