import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  compileSitModules,
  loadCompiled,
  mockState,
  projectRoot,
  resetTestDatabase,
} from './sit/helpers.mjs';

compileSitModules();
const localeMod = loadCompiled('src/i18n/locale.js');
const localeStoreMod = loadCompiled('src/store/localeStore.js');
const repo = loadCompiled('src/database/repository.js');
const backup = loadCompiled('src/services/backupService.js');
const secureKeys = loadCompiled('src/services/secureKeys.js');
const appBootstrapMod = loadCompiled('src/utils/appBootstrap.js');
const backupRestoreFlowMod = loadCompiled('src/utils/backupRestoreFlow.js');

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('B1.1: Language resolution validates exact vi/en and rejects missing/unsupported/non-string values', () => {
  assert.equal(localeMod.DEFAULT_APP_LANGUAGE, 'vi');
  assert.deepEqual(localeMod.SUPPORTED_APP_LANGUAGES, ['vi', 'en']);

  assert.equal(localeMod.isSupportedAppLanguage('vi'), true);
  assert.equal(localeMod.isSupportedAppLanguage('en'), true);
  assert.equal(localeMod.isSupportedAppLanguage('ja'), false);
  assert.equal(localeMod.isSupportedAppLanguage('en-US'), false);
  assert.equal(localeMod.isSupportedAppLanguage('VI'), false);
  assert.equal(localeMod.isSupportedAppLanguage(''), false);
  assert.equal(localeMod.isSupportedAppLanguage(null), false);
  assert.equal(localeMod.isSupportedAppLanguage(undefined), false);
  assert.equal(localeMod.isSupportedAppLanguage(123), false);

  assert.equal(localeMod.resolveAppLanguage('vi'), 'vi');
  assert.equal(localeMod.resolveAppLanguage('en'), 'en');
  assert.equal(localeMod.resolveAppLanguage(null), 'vi');
  assert.equal(localeMod.resolveAppLanguage(undefined), 'vi');
  assert.equal(localeMod.resolveAppLanguage('ja'), 'vi');
  assert.equal(localeMod.resolveAppLanguage(''), 'vi');
  assert.equal(localeMod.resolveAppLanguage({}), 'vi');
});

test('B1.2: LocaleStore hydration, explicit setter, error non-falsification, and idempotency', async () => {
  const { db } = await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  // Missing preference -> 'vi', hydrated=true, persisted=false
  const h1 = await store.getState().hydrate();
  assert.equal(h1, 'vi');
  assert.equal(store.getState().hydrated, true);
  assert.equal(store.getState().persisted, false);
  assert.equal(store.getState().appLanguage, 'vi');

  // Explicit selection 'en' persists to SQLite app_settings
  const resEn = await store.getState().setAppLanguage('en');
  assert.deepEqual(resEn, { ok: true, appLanguage: 'en', persisted: true });
  assert.equal(await repo.getSetting('app_language'), 'en');
  assert.equal(localeStoreMod.getAppLanguage(), 'en');

  // Repeated setter call is safe and preserves 'en'
  const resEn2 = await store.getState().setAppLanguage('en');
  assert.deepEqual(resEn2, { ok: true, appLanguage: 'en', persisted: true });

  // Simulate cold restart (reset in-memory store, re-hydrate from SQLite)
  store.getState().resetForTest();
  assert.equal(store.getState().hydrated, false);
  const h2 = await store.getState().hydrate();
  assert.equal(h2, 'en');
  assert.equal(store.getState().persisted, true);

  // Duplicate hydrate() when already hydrated returns cached value safely
  const hDup = await store.getState().hydrate();
  assert.equal(hDup, 'en');

  // Invalid stored value falls back to 'vi' and persisted=false
  await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('app_language', 'fr');`);
  store.getState().resetForTest();
  const hInvalid = await store.getState().hydrate();
  assert.equal(hInvalid, 'vi');
  assert.equal(store.getState().persisted, false);

  // Explicit selection 'vi' persists cleanly
  const resVi = await store.getState().setAppLanguage('vi');
  assert.deepEqual(resVi, { ok: true, appLanguage: 'vi', persisted: true });
  assert.equal(await repo.getSetting('app_language'), 'vi');

  // Unsupported runtime value rejected without writing
  const resBad = await store.getState().setAppLanguage('de');
  assert.equal(resBad.ok, false);
  assert.equal(resBad.persisted, false);
  assert.equal(await repo.getSetting('app_language'), 'vi');
});

test('B1.2b: Hydration & persistence failure fall back safely without hanging or falsely claiming save', async () => {
  const { db } = await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  // Simulate DB read failure during hydrate()
  const origGetFirst = db.getFirstAsync.bind(db);
  db.getFirstAsync = async () => {
    throw new Error('SQLITE_READ_FAIL');
  };
  try {
    const hErr = await store.getState().hydrate();
    assert.equal(hErr, 'vi');
    assert.equal(store.getState().hydrated, true);
    assert.equal(store.getState().persisted, false);
    assert.ok(store.getState().error?.includes('SQLITE_READ_FAIL'));
  } finally {
    db.getFirstAsync = origGetFirst;
  }

  // Simulate DB write failure during setAppLanguage('en')
  const origRun = db.runAsync.bind(db);
  db.runAsync = async () => {
    throw new Error('SQLITE_WRITE_FAIL');
  };
  try {
    const wErr = await store.getState().setAppLanguage('en');
    assert.equal(wErr.ok, false);
    assert.equal(wErr.persisted, false);
    assert.equal(store.getState().appLanguage, 'vi');
    assert.equal(store.getState().persisted, false);
    assert.ok(store.getState().error?.includes('SQLITE_WRITE_FAIL'));
  } finally {
    db.runAsync = origRun;
  }
});

test('B1.3: Option D constraints & startup bootstrap isolation (P1)', async () => {
  const localeStoreTs = fs.readFileSync(path.join(projectRoot, 'src/store/localeStore.ts'), 'utf8');
  const localeTs = fs.readFileSync(path.join(projectRoot, 'src/i18n/locale.ts'), 'utf8');

  // Option D: no OS locale detection anywhere in locale foundation
  for (const src of [localeStoreTs, localeTs]) {
    assert.equal(/DateTimeFormat|expo-localization|AppleLocale|localeIdentifier/i.test(src), false);
  }

  // Scenario 1-3: Unrelated init failures (Gemini, FieldStore, Notifications) do NOT block locale hydration
  for (const failingStep of ['gemini', 'field', 'notifPerm', 'notifSync', 'notifInit']) {
    await resetTestDatabase();
    await repo.setSetting('app_language', 'en');
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();

    let readyCalls = 0;
    const events = [];
    await appBootstrapMod.runAppBootstrap({
      initDatabase: async () => { events.push('db'); },
      hydrateLocale: async () => {
        events.push('hydrateLocale:start');
        await store.getState().hydrate();
        events.push('hydrateLocale:end');
      },
      markLocaleDbFailure: (e) => store.getState().markDbInitFailure(e),
      initGeminiKeys: async () => {
        if (failingStep === 'gemini') throw new Error('GEMINI_KEY_INIT_FAIL');
      },
      loadFieldStore: async () => {
        if (failingStep === 'field') throw new Error('FIELD_LOAD_FAIL');
      },
      requestNotificationPermission: async () => {
        if (failingStep === 'notifPerm') throw new Error('NOTIF_PERM_FAIL');
        return false;
      },
      syncNotifications: async () => {
        if (failingStep === 'notifSync') throw new Error('NOTIF_SYNC_FAIL');
      },
      handleInitialNotification: async () => {
        if (failingStep === 'notifInit') throw new Error('NOTIF_INIT_FAIL');
      },
      onReady: () => {
        readyCalls += 1;
        events.push('ready');
      },
      onError: () => {},
    });

    assert.equal(readyCalls, 1, `onReady must fire once when ${failingStep} fails`);
    assert.equal(store.getState().appLanguage, 'en', `saved 'en' preserved when ${failingStep} fails`);
    assert.equal(store.getState().hydrated, true);
    assert.equal(store.getState().persisted, true);
    assert.ok(events.indexOf('hydrateLocale:end') < events.indexOf('ready'));
  }

  // Scenario 4: onReady waits for deferred hydrateLocale() before firing
  {
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();
    const hydrateDeferred = createDeferred();
    let readyBeforeResolve = false;
    let readyCount = 0;

    const bootstrapPromise = appBootstrapMod.runAppBootstrap({
      initDatabase: async () => {},
      hydrateLocale: () => hydrateDeferred.promise,
      markLocaleDbFailure: (e) => store.getState().markDbInitFailure(e),
      initGeminiKeys: async () => {},
      loadFieldStore: async () => {},
      requestNotificationPermission: async () => false,
      syncNotifications: async () => {},
      handleInitialNotification: async () => {},
      onReady: () => {
        readyCount += 1;
      },
      onError: () => {},
    });

    await Promise.resolve();
    await Promise.resolve();
    readyBeforeResolve = readyCount > 0;
    assert.equal(readyBeforeResolve, false, 'onReady must not fire before hydrateLocale settles');

    hydrateDeferred.resolve();
    await bootstrapPromise;
    assert.equal(readyCount, 1);
  }

  // Scenario 5: Locale read failure during hydrate() settles to 'vi', hydrated=true, persisted=false, error set
  {
    const { db } = await resetTestDatabase();
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();
    const origGetFirst = db.getFirstAsync.bind(db);
    db.getFirstAsync = async (sql, ...args) => {
      if (String(sql).includes('app_settings')) {
        throw new Error('LOCALE_READ_FAIL');
      }
      return origGetFirst(sql, ...args);
    };
    try {
      let readyCount = 0;
      await appBootstrapMod.runAppBootstrap({
        initDatabase: async () => {},
        hydrateLocale: () => store.getState().hydrate(),
        markLocaleDbFailure: (e) => store.getState().markDbInitFailure(e),
        initGeminiKeys: async () => {},
        loadFieldStore: async () => {},
        requestNotificationPermission: async () => false,
        syncNotifications: async () => {},
        handleInitialNotification: async () => {},
        onReady: () => { readyCount += 1; },
        onError: () => {},
      });
      assert.equal(readyCount, 1);
      assert.equal(store.getState().appLanguage, 'vi');
      assert.equal(store.getState().hydrated, true);
      assert.equal(store.getState().persisted, false);
      assert.ok(store.getState().error?.includes('LOCALE_READ_FAIL'));
    } finally {
      db.getFirstAsync = origGetFirst;
    }
  }

  // Scenario 6: initDatabase() failure marks DB init failure without hanging or claiming persisted=true
  {
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();
    let readyCount = 0;
    let recordedErr = null;

    await appBootstrapMod.runAppBootstrap({
      initDatabase: async () => {
        throw new Error('DB_OPEN_CRASH');
      },
      hydrateLocale: async () => {
        throw new Error('hydrateLocale must not run when initDatabase fails');
      },
      markLocaleDbFailure: (e) => store.getState().markDbInitFailure(e),
      initGeminiKeys: async () => {},
      loadFieldStore: async () => {},
      requestNotificationPermission: async () => false,
      syncNotifications: async () => {},
      handleInitialNotification: async () => {},
      onReady: () => { readyCount += 1; },
      onError: (_stage, e) => { recordedErr = e; },
    });

    assert.equal(readyCount, 1);
    assert.ok(recordedErr instanceof Error && recordedErr.message.includes('DB_OPEN_CRASH'));
    assert.equal(store.getState().appLanguage, 'vi');
    assert.equal(store.getState().hydrated, true);
    assert.equal(store.getState().persisted, false);
    assert.ok(store.getState().error?.includes('DB_OPEN_CRASH'));
  }
});

test('B1.3b: Post-restore locale hydration is awaited before restore success (P2)', async () => {
  // 1. Deferred forceHydrateLocale must finish BEFORE onSuccess fires
  {
    const { db } = await resetTestDatabase();
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();
    await repo.setSetting('app_language', 'en');
    const enBackup = await backup.exportBackupPayloadWithDb(db);
    await repo.setSetting('app_language', 'vi');
    await store.getState().hydrate({ force: true });
    assert.equal(store.getState().appLanguage, 'vi');

    const hydrateDeferred = createDeferred();
    const timeline = [];
    let successSawLang = null;
    let successLocaleResult = null;
    let presentedAlert = null;

    const restorePromise = backupRestoreFlowMod.runBackupRestoreWithSync({
      pickAndRestore: async () => {
        await backup.restoreBackupPayloadWithDb(db, enBackup);
        timeline.push('restored');
        return {
          cancelled: false,
          summary: {
            inserted: 1,
            overwrittenSettings: 1,
            skippedDuplicate: 0,
            preservedConflict: 0,
            skippedOrphan: 0,
          },
        };
      },
      loadData: async () => {
        timeline.push('loadData');
      },
      onBackupRestored: () =>
        backupRestoreFlowMod.runQuestPostRestoreSync({
          loadVocabulary: async () => {},
          loadStats: async () => {},
          refreshCounts: async () => {},
          loadFieldStore: async () => {},
          forceHydrateLocale: async () => {
            timeline.push('forceHydrate:start');
            await hydrateDeferred.promise;
            await store.getState().hydrate({ force: true });
            timeline.push('forceHydrate:end');
          },
          getLocaleError: () => store.getState().error,
          getEffectiveAppLanguage: () => store.getState().appLanguage,
          syncNotifications: async () => {},
          onLocaleWarning: (msg) => timeline.push(`warn:${msg}`),
        }),
      onSuccess: (summary, localeResult) => {
        successSawLang = store.getState().appLanguage;
        successLocaleResult = localeResult;
        presentedAlert = backupRestoreFlowMod.formatBackupRestoreAlert(summary, localeResult);
        timeline.push('onSuccess');
      },
    });

    await new Promise((r) => setTimeout(r, 10));
    assert.equal(timeline.includes('forceHydrate:start'), true);
    assert.equal(timeline.includes('onSuccess'), false, 'onSuccess must wait for forceHydrateLocale');

    hydrateDeferred.resolve();
    const result = await restorePromise;
    assert.equal(result.cancelled, false);
    assert.equal(successSawLang, 'en');
    assert.deepEqual(successLocaleResult, {
      localeSynced: true,
      localeError: null,
      effectiveAppLanguage: 'en',
    });
    assert.equal(presentedAlert?.isLocaleWarning, false);
    assert.equal(presentedAlert?.title, 'Khôi phục thành công');
    assert.ok(timeline.indexOf('forceHydrate:end') < timeline.indexOf('onSuccess'));
  }

  // 2. Hydration failure during post-restore sync propagates partial-success warning without falsely claiming restored locale
  {
    const { db } = await resetTestDatabase();
    const store = localeStoreMod.useLocaleStore;
    store.getState().resetForTest();
    let warned = null;
    let successCount = 0;
    let receivedLocaleResult = null;
    let presentedAlert = null;

    await backupRestoreFlowMod.runBackupRestoreWithSync({
      pickAndRestore: async () => ({
        cancelled: false,
        summary: {
          inserted: 3,
          overwrittenSettings: 2,
          skippedDuplicate: 1,
          preservedConflict: 0,
          skippedOrphan: 0,
        },
      }),
      loadData: async () => {},
      onBackupRestored: async () => {
        const origGetFirst = db.getFirstAsync.bind(db);
        db.getFirstAsync = async (sql, ...args) => {
          if (String(sql).includes('app_settings')) {
            throw new Error('POST_RESTORE_LOCALE_FAIL');
          }
          return origGetFirst(sql, ...args);
        };
        try {
          const syncRes = await backupRestoreFlowMod.runQuestPostRestoreSync({
            loadVocabulary: async () => {},
            loadStats: async () => {},
            refreshCounts: async () => {},
            loadFieldStore: async () => {},
            forceHydrateLocale: () => store.getState().hydrate({ force: true }),
            getLocaleError: () => store.getState().error,
            getEffectiveAppLanguage: () => store.getState().appLanguage,
            syncNotifications: async () => {},
            onLocaleWarning: (msg) => { warned = msg; },
          });
          assert.equal(syncRes.localeSynced, false);
          assert.equal(syncRes.effectiveAppLanguage, 'vi');
          assert.ok(syncRes.localeError?.includes('POST_RESTORE_LOCALE_FAIL'));
          return syncRes;
        } finally {
          db.getFirstAsync = origGetFirst;
        }
      },
      onSuccess: (summary, localeResult) => {
        successCount += 1;
        receivedLocaleResult = localeResult;
        presentedAlert = backupRestoreFlowMod.formatBackupRestoreAlert(summary, localeResult);
      },
    });

    assert.equal(successCount, 1);
    assert.ok(warned?.includes('POST_RESTORE_LOCALE_FAIL'));
    assert.equal(receivedLocaleResult?.localeSynced, false);
    assert.equal(receivedLocaleResult?.effectiveAppLanguage, 'vi');
    assert.equal(presentedAlert?.isLocaleWarning, true);
    assert.ok(presentedAlert?.message.includes('Tiếng Việt'));
    assert.ok(presentedAlert?.message.includes('Đã thêm: 3'));
    assert.equal(presentedAlert?.message.includes('POST_RESTORE_LOCALE_FAIL'), false);
    assert.equal(store.getState().persisted, false);
    assert.equal(store.getState().appLanguage, 'vi');
  }

  // 3. Cancelled restore skips loadData, onBackupRestored, and onSuccess
  {
    let sideEffects = 0;
    const res = await backupRestoreFlowMod.runBackupRestoreWithSync({
      pickAndRestore: async () => ({ cancelled: true }),
      loadData: async () => { sideEffects += 1; },
      onBackupRestored: async () => { sideEffects += 1; },
      onSuccess: () => { sideEffects += 1; },
    });
    assert.equal(res.cancelled, true);
    assert.equal(sideEffects, 0);
  }
});

test('B1.3c: F1/F2 Concurrent post-restore refresh + locale hydration, failure isolation & alert decision', async () => {
  // F2-6 & F2-7: Locale hydration starts before unresolved data refreshes settle,
  // and overall sync/onSuccess waits until locale hydration settles.
  {
    const vocabDef = createDeferred();
    const statsDef = createDeferred();
    const countsDef = createDeferred();
    const fieldDef = createDeferred();
    const localeDef = createDeferred();
    const events = [];
    let currentLang = 'vi';
    let onSuccessCalled = false;

    const restorePromise = backupRestoreFlowMod.runBackupRestoreWithSync({
      pickAndRestore: async () => ({
        cancelled: false,
        summary: {
          inserted: 2,
          overwrittenSettings: 1,
          skippedDuplicate: 0,
          preservedConflict: 0,
          skippedOrphan: 0,
        },
      }),
      loadData: async () => { events.push('loadData'); },
      onBackupRestored: () =>
        backupRestoreFlowMod.runQuestPostRestoreSync({
          loadVocabulary: () => vocabDef.promise,
          loadStats: () => statsDef.promise,
          refreshCounts: () => countsDef.promise,
          loadFieldStore: () => fieldDef.promise,
          forceHydrateLocale: async () => {
            events.push('forceHydrate:started');
            await localeDef.promise;
            currentLang = 'en';
            events.push('forceHydrate:settled');
          },
          getLocaleError: () => null,
          getEffectiveAppLanguage: () => currentLang,
          syncNotifications: async () => { events.push('syncNotifications'); },
        }),
      onSuccess: (_summary, localeResult) => {
        onSuccessCalled = true;
        events.push(`onSuccess:${localeResult?.effectiveAppLanguage}`);
      },
    });

    // Yield microtasks so loadData finishes and Promise.allSettled starts all 5 operations
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    // All 4 data refreshes are still unresolved, yet forceHydrateLocale MUST have started already!
    assert.equal(events.includes('forceHydrate:started'), true);
    assert.equal(onSuccessCalled, false);

    // Resolve all 4 data refreshes while localeDef remains pending -> onSuccess must STILL wait
    vocabDef.resolve();
    statsDef.resolve();
    countsDef.resolve();
    fieldDef.resolve();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(onSuccessCalled, false, 'onSuccess must wait for forceHydrateLocale');

    // Now resolve localeDef
    localeDef.resolve();
    await restorePromise;
    assert.equal(onSuccessCalled, true);
    assert.ok(events.indexOf('forceHydrate:settled') < events.indexOf('onSuccess:en'));
  }

  // F2-8 & F2-10: Data refresh rejections and notification sync failure do not suppress or overwrite locale status
  {
    let localeRan = false;
    const res = await backupRestoreFlowMod.runQuestPostRestoreSync({
      loadVocabulary: async () => { throw new Error('VOCAB_REFRESH_ERR'); },
      loadStats: async () => {},
      refreshCounts: async () => {},
      loadFieldStore: async () => { throw new Error('FIELD_REFRESH_ERR'); },
      forceHydrateLocale: async () => { localeRan = true; },
      getLocaleError: () => null,
      getEffectiveAppLanguage: () => 'en',
      syncNotifications: async () => { throw new Error('NOTIF_SYNC_ERR'); },
    });

    assert.equal(localeRan, true);
    assert.equal(res.localeSynced, true);
    assert.equal(res.localeError, null);
    assert.equal(res.effectiveAppLanguage, 'en');
  }

  // F1-2 & F2-9: Partial-success alert reports actual effective language ('en' or 'vi') without raw error text
  {
    const summary = {
      inserted: 4,
      overwrittenSettings: 1,
      skippedDuplicate: 2,
      preservedConflict: 1,
      skippedOrphan: 0,
    };
    const enFallbackAlert = backupRestoreFlowMod.formatBackupRestoreAlert(summary, {
      localeSynced: false,
      localeError: 'SQLITE_INTERNAL_STACK',
      effectiveAppLanguage: 'en',
    });
    assert.equal(enFallbackAlert.isLocaleWarning, true);
    assert.ok(enFallbackAlert.message.includes('English'));
    assert.equal(enFallbackAlert.message.includes('SQLITE_INTERNAL_STACK'), false);
  }

  // F1-5: Failed/checksum-invalid restore invokes neither loadData, onBackupRestored, nor onSuccess
  {
    let postRestoreCalls = 0;
    await assert.rejects(
      () =>
        backupRestoreFlowMod.runBackupRestoreWithSync({
          pickAndRestore: async () => { throw new Error('CHECKSUM_MISMATCH'); },
          loadData: async () => { postRestoreCalls += 1; },
          onBackupRestored: async () => { postRestoreCalls += 1; },
          onSuccess: () => { postRestoreCalls += 1; },
        }),
      /CHECKSUM_MISMATCH/
    );
    assert.equal(postRestoreCalls, 0);
  }
});

test('B1.4: Backup export & restore compatibility for app_language without mutating learning data or exposing secrets', async () => {
  const { db } = await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  // Seed SecureStore secret + learning vocabulary item
  mockState.secureStore.clear();
  await secureKeys.saveSecureGeminiKeys(['SECRET_KEY_NEVER_IN_BACKUP']);
  await repo.insertVocabulary({
    id: 'v_b1_1',
    original_term: 'Cache',
    tw_term: '快取',
    tw_traditional: '快取',
    pinyin: 'kuài qǔ',
    vi: 'Bộ nhớ đệm',
    context_sentence: '快取很重要',
    captured_at: Date.now(),
    scope: 'domain',
    kind: 'term',
    topic: 'it',
  });

  // 1. Export includes app_language='en' and excludes SecureStore secrets
  await store.getState().setAppLanguage('en');
  const exported = await backup.exportBackupPayloadWithDb(db);
  const exportedJson = JSON.stringify(exported);
  assert.equal(exportedJson.includes('SECRET_KEY_NEVER_IN_BACKUP'), false);
  const exportedLangRow = exported.data.app_settings.find((r) => r.key === 'app_language');
  assert.equal(exportedLangRow?.value, 'en');

  // Check schema user_version stays 3
  const uv = await db.getFirstAsync(`PRAGMA user_version;`);
  assert.equal(uv?.user_version, 3);

  // 2. Legacy backup omitting app_language preserves valid local 'en'
  const legacyPayload = structuredClone(exported);
  legacyPayload.data.app_settings = legacyPayload.data.app_settings.filter((r) => r.key !== 'app_language');
  // Re-sign checksum via export helper pattern: compute SHA-256 or use exportBackupPayloadWithDb on a db without app_language
  await resetTestDatabase();
  await repo.setSetting('app_language', 'en');
  // Build a valid legacy backup without app_language by exporting before setting, wait: let's export from a clean DB without app_language!
  const cleanDbWrap = await resetTestDatabase();
  const cleanLegacyBackup = await backup.exportBackupPayloadWithDb(cleanDbWrap.db);
  assert.equal(cleanLegacyBackup.data.app_settings.some((r) => r.key === 'app_language'), false);

  // Now set local app_language = 'en', restore legacy backup -> local 'en' must be preserved!
  await repo.setSetting('app_language', 'en');
  await backup.restoreBackupPayloadWithDb(cleanDbWrap.db, cleanLegacyBackup);
  assert.equal(await repo.getSetting('app_language'), 'en');

  // 3. Valid-checksummed backup with invalid app_language ('fr') does not overwrite local 'en',
  // while valid settings/data in the same backup still restore cleanly
  const tamperedBackup = structuredClone(exported);
  const tamperedRow = tamperedBackup.data.app_settings.find((r) => r.key === 'app_language');
  tamperedRow.value = 'fr';

  const signedInvalidBackup = structuredClone(tamperedBackup);
  signedInvalidBackup.data.app_settings.push({ key: 'quest_time', value: '21:15' });
  const { checksum_sha256: _ignoredChecksum, ...payloadWithoutChecksum } = signedInvalidBackup;
  signedInvalidBackup.checksum_sha256 = backup.computeBackupChecksum(payloadWithoutChecksum);

  await repo.setSetting('app_language', 'en');
  await repo.setSetting('quest_time', '20:00');
  await backup.restoreBackupPayloadWithDb(cleanDbWrap.db, signedInvalidBackup);
  assert.equal(await repo.getSetting('app_language'), 'en');
  assert.equal(await repo.getSetting('quest_time'), '21:15');

  // Also verify valid 'en' backup restores cleanly over 'vi'
  await repo.setSetting('app_language', 'vi');
  await backup.restoreBackupPayloadWithDb(cleanDbWrap.db, exported);
  assert.equal(await repo.getSetting('app_language'), 'en');
  await store.getState().hydrate({ force: true });
  assert.equal(store.getState().appLanguage, 'en');

  // 4. Restore valid 'vi' backup switches back to 'vi' and preserves vocabulary untouched
  await repo.setSetting('app_language', 'vi');
  const exportedVi = await backup.exportBackupPayloadWithDb(cleanDbWrap.db);
  await repo.setSetting('app_language', 'en');
  await backup.restoreBackupPayloadWithDb(cleanDbWrap.db, exportedVi);
  assert.equal(await repo.getSetting('app_language'), 'vi');

  // Verify invalid backup language value rejected by validator & tampered-checksum backup rejected cleanly
  assert.equal(backup.isValidRestorableSetting('app_language', 'fr'), false);
  assert.equal(backup.isValidRestorableSetting('app_language', ''), false);
  assert.equal(backup.isValidRestorableSetting('app_language', 'en'), true);
  assert.equal(backup.isValidRestorableSetting('app_language', 'vi'), true);
  await assert.rejects(() => backup.restoreBackupPayloadWithDb(cleanDbWrap.db, tamperedBackup));
  assert.equal(await repo.getSetting('app_language'), 'vi');

  // Verify learning vocabulary row remained untouched across backup/restore
  const vocabRow = await cleanDbWrap.db.getFirstAsync(
    `SELECT original_term, tw_traditional, vi FROM vocabulary WHERE original_term = 'Cache'`
  );
  assert.equal(vocabRow?.original_term, 'Cache');
  assert.equal(vocabRow?.tw_traditional, '快取');
  assert.equal(vocabRow?.vi, 'Bộ nhớ đệm');
});
