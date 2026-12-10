export interface AppBootstrapDeps {
  initDatabase: () => Promise<void>;
  hydrateLocale: () => Promise<unknown>;
  markLocaleDbFailure: (err: unknown) => void;
  initGeminiKeys: () => Promise<void>;
  loadFieldStore: () => Promise<void>;
  requestNotificationPermission: () => Promise<unknown>;
  syncNotifications: () => Promise<void>;
  handleInitialNotification: () => Promise<void>;
  onReady: () => void;
  onError?: (stage: string, err: unknown) => void;
}

/**
 * Isolated startup bootstrap:
 * 1. Initializes SQLite first.
 * 2. Awaits locale hydration directly after DB init (never skipped/cancelled by Gemini, Field, or Notification errors).
 * 3. If DB init itself fails, settles localeStore to safe in-memory 'vi' without claiming persistence.
 * 4. Runs unrelated startup tasks with isolated error handling and releases readiness only after locale settles.
 */
export async function runAppBootstrap(deps: AppBootstrapDeps): Promise<void> {
  const report = (stage: string, err: unknown) => {
    if (deps.onError) {
      deps.onError(stage, err);
    } else {
      console.error(`Setup error (${stage}):`, err);
    }
  };

  let dbOk = false;
  try {
    await deps.initDatabase();
    dbOk = true;
  } catch (err) {
    report('initDatabase', err);
    deps.markLocaleDbFailure(err);
  }

  try {
    if (dbOk) {
      try {
        await deps.hydrateLocale();
      } catch (err) {
        report('hydrateLocale', err);
        deps.markLocaleDbFailure(err);
      }
    }

    const nonLocaleTasks: Array<{ stage: string; run: () => Promise<unknown> }> = [
      { stage: 'initGeminiKeys', run: deps.initGeminiKeys },
      ...(dbOk ? [{ stage: 'loadFieldStore', run: deps.loadFieldStore }] : []),
    ];

    const settled = await Promise.allSettled(nonLocaleTasks.map((t) => t.run()));
    settled.forEach((res, idx) => {
      if (res.status === 'rejected') {
        report(nonLocaleTasks[idx].stage, res.reason);
      }
    });

    try {
      await deps.requestNotificationPermission();
    } catch (err) {
      report('requestNotificationPermission', err);
    }

    if (dbOk) {
      try {
        await deps.syncNotifications();
      } catch (err) {
        report('syncNotifications', err);
      }
    }

    try {
      await deps.handleInitialNotification();
    } catch (err) {
      report('handleInitialNotification', err);
    }
  } finally {
    deps.onReady();
  }
}
