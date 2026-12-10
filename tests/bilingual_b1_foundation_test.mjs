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

test('B1.3: Startup hydration gate & Option D constraints verified in source', () => {
  const appTsx = fs.readFileSync(path.join(projectRoot, 'App.tsx'), 'utf8');
  const localeStoreTs = fs.readFileSync(path.join(projectRoot, 'src/store/localeStore.ts'), 'utf8');
  const localeTs = fs.readFileSync(path.join(projectRoot, 'src/i18n/locale.ts'), 'utf8');
  const questTsx = fs.readFileSync(path.join(projectRoot, 'src/screens/QuestScreen.tsx'), 'utf8');

  assert.match(appTsx, /useLocaleStore\.getState\(\)\.hydrate\(\)/);
  assert.match(appTsx, /if\s*\(!isReady\)/);
  // Hydration runs inside setup() before finally { setIsReady(true); }
  const hydrateIdx = appTsx.indexOf('useLocaleStore.getState().hydrate()');
  const readyIdx = appTsx.indexOf('setIsReady(true)');
  assert.ok(hydrateIdx > 0 && readyIdx > hydrateIdx);

  // Option D: no OS locale detection anywhere in locale foundation
  for (const src of [localeStoreTs, localeTs]) {
    assert.equal(/DateTimeFormat|expo-localization|AppleLocale|localeIdentifier/i.test(src), false);
  }

  // Post-restore sync in QuestScreen
  assert.match(questTsx, /useLocaleStore\.getState\(\)\.hydrate\(\{\s*force:\s*true\s*\}\)/);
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

  // 3. Invalid backup language does not overwrite valid local 'en'
  const invalidBackup = structuredClone(exported);
  const invalidRow = invalidBackup.data.app_settings.find((r) => r.key === 'app_language');
  invalidRow.value = 'fr';
  // Use exported checksum? Restore validates checksum, so test isValidRestorableSetting indirectly or sign via internal canonical?
  // Note: checksum rejects tampered payloads too; let's verify valid 'en' and valid 'vi' restore from genuine exports!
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

  // Verify invalid backup language value rejected by validator & tampered backup rejected cleanly
  assert.equal(backup.isValidRestorableSetting('app_language', 'fr'), false);
  assert.equal(backup.isValidRestorableSetting('app_language', ''), false);
  assert.equal(backup.isValidRestorableSetting('app_language', 'en'), true);
  assert.equal(backup.isValidRestorableSetting('app_language', 'vi'), true);
  await assert.rejects(() => backup.restoreBackupPayloadWithDb(cleanDbWrap.db, invalidBackup));
  assert.equal(await repo.getSetting('app_language'), 'vi');

  // Verify learning vocabulary row remained untouched across backup/restore
  const vocabRow = await cleanDbWrap.db.getFirstAsync(
    `SELECT original_term, tw_traditional, vi FROM vocabulary WHERE original_term = 'Cache'`
  );
  assert.equal(vocabRow?.original_term, 'Cache');
  assert.equal(vocabRow?.tw_traditional, '快取');
  assert.equal(vocabRow?.vi, 'Bộ nhớ đệm');
});
