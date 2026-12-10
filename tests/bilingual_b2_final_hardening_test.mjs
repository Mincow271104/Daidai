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
const i18nMod = loadCompiled('src/i18n/index.js');
const localeStoreMod = loadCompiled('src/store/localeStore.js');
const localeSettingsMod = loadCompiled('src/utils/localeSettingsFlow.js');
const notifMod = loadCompiled('src/services/notifications.js');
const repo = loadCompiled('src/database/repository.js');

function getNotificationsMockModule() {
  return mockState.notificationsApi;
}

test('H1.1: Real syncAllSmartNotificationsDetailed refreshes all enabled types & prevents duplicates', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  await repo.insertVocabulary({
    id: 'v_h1_1',
    original_term: 'Container',
    tw_term: '容器',
    tw_traditional: '容器',
    pinyin: 'róng qì',
    vi: 'Container',
    context_sentence: '容器啟動了',
    captured_at: Date.now(),
    scope: 'domain',
    kind: 'term',
    topic: 'it',
  });

  mockState.scheduledNotifications = [
    { identifier: 'unrelated_alarm', content: { data: { type: 'custom_user' } } },
    { identifier: 'old_ev', content: { data: { type: 'evening_quest' } } },
  ];

  const expNotif = getNotificationsMockModule();
  const origReqPerm = expNotif.requestPermissionsAsync;
  let permRequests = 0;
  expNotif.requestPermissionsAsync = async () => {
    permRequests += 1;
    return { status: 'granted' };
  };

  try {
    const res1 = await localeSettingsMod.selectAppLanguageWithSync({
      next: 'en',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });
    assert.equal(res1.ok, true);
    assert.equal(res1.persisted, true);
    assert.equal(res1.appLanguage, 'en');
    assert.equal(res1.notificationSyncWarning, undefined);
    assert.equal(localeSettingsMod.getLanguageChangeAlert(res1), null);
    assert.equal(permRequests, 0);

    // Repeat switch back to vi and then en -> no duplicate DaiDai-managed notifications
    await localeSettingsMod.selectAppLanguageWithSync({
      next: 'vi',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });
    await localeSettingsMod.selectAppLanguageWithSync({
      next: 'en',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });

    const daidaiTypes = mockState.scheduledNotifications
      .map((n) => n.content?.data?.type)
      .filter((t) => t === 'evening_quest' || t === 'streak_saver' || t === 'morning_phrase');
    assert.equal(daidaiTypes.filter((t) => t === 'evening_quest').length, 1);
    assert.equal(daidaiTypes.filter((t) => t === 'streak_saver').length, 1);
    assert.equal(daidaiTypes.filter((t) => t === 'morning_phrase').length, 1);
    assert.equal(
      mockState.scheduledNotifications.some((n) => n.identifier === 'unrelated_alarm'),
      true
    );
    assert.equal(
      mockState.scheduledNotifications.some((n) => n.content?.data?.type === 'test'),
      false
    );
  } finally {
    expNotif.requestPermissionsAsync = origReqPerm;
  }
});

test('H1.2: Partial scheduling failure reports failed type while refreshing other types & keeping new language', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  await store.getState().hydrate();

  const expNotif = getNotificationsMockModule();
  const origSchedule = expNotif.scheduleNotificationAsync;
  expNotif.scheduleNotificationAsync = async (req) => {
    if (req?.content?.data?.type === 'streak_saver') {
      throw new Error('NATIVE_SCHEDULE_STREAK_FAIL');
    }
    return origSchedule(req);
  };

  try {
    const res = await localeSettingsMod.selectAppLanguageWithSync({
      next: 'en',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });

    assert.equal(res.ok, true);
    assert.equal(res.persisted, true);
    assert.equal(res.appLanguage, 'en');
    assert.equal(await repo.getSetting('app_language'), 'en');
    assert.deepEqual(res.failedNotificationTypes, ['streak_saver']);
    assert.ok(res.notificationSyncWarning?.includes('streak_saver'));

    // Other two enabled types STILL refreshed in English!
    const morning = mockState.scheduledNotifications.find(
      (n) => n.content?.data?.type === 'morning_phrase'
    );
    assert.ok(morning?.content?.title.includes('Good morning'));

    // Warning alert MUST be in newly selected 'en', not stale 'vi'!
    const alertInfo = localeSettingsMod.getLanguageChangeAlert(res);
    assert.equal(alertInfo?.title, i18nMod.translate('en', 'settings.langNotifWarnTitle'));
    assert.equal(alertInfo?.message, i18nMod.translate('en', 'settings.langNotifWarnMessage'));
  } finally {
    expNotif.scheduleNotificationAsync = origSchedule;
  }
});

test('H1.3: Cancellation failure & total failure are truthfully reported without rolling back language', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  await store.getState().hydrate();

  mockState.scheduledNotifications = [
    { identifier: 'ev_1', content: { data: { type: 'evening_quest' } } },
    { identifier: 'unrelated_keep', content: { data: { type: 'user_custom' } } },
  ];

  const expNotif = getNotificationsMockModule();
  const origCancel = expNotif.cancelScheduledNotificationAsync;
  const origGetAll = expNotif.getAllScheduledNotificationsAsync;

  // 1. Cancellation failure for evening_quest only -> partial failure reported
  expNotif.cancelScheduledNotificationAsync = async (id) => {
    if (id === 'ev_1') throw new Error('CANCEL_ERR');
    return origCancel(id);
  };
  try {
    const partialRes = await localeSettingsMod.selectAppLanguageWithSync({
      next: 'en',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });
    assert.equal(partialRes.ok, true);
    assert.equal(partialRes.persisted, true);
    assert.equal(partialRes.appLanguage, 'en');
    assert.deepEqual(partialRes.failedNotificationTypes, ['evening_quest']);
    assert.ok(partialRes.notificationSyncWarning?.includes('evening_quest'));
  } finally {
    expNotif.cancelScheduledNotificationAsync = origCancel;
  }

  // 2. Total failure (getAllScheduledNotificationsAsync throws for all 3 types)
  expNotif.getAllScheduledNotificationsAsync = async () => {
    throw new Error('OS_NOTIF_BRIDGE_DOWN');
  };
  try {
    const totalRes = await localeSettingsMod.selectAppLanguageWithSync({
      next: 'vi',
      setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
      syncNotifications: notifMod.syncAllSmartNotificationsDetailed,
    });
    assert.equal(totalRes.ok, true);
    assert.equal(totalRes.persisted, true);
    assert.equal(totalRes.appLanguage, 'vi');
    assert.equal(await repo.getSetting('app_language'), 'vi');
    assert.deepEqual(totalRes.failedNotificationTypes, [
      'evening_quest',
      'streak_saver',
      'morning_phrase',
    ]);
    const alertVi = localeSettingsMod.getLanguageChangeAlert(totalRes);
    assert.equal(alertVi?.title, i18nMod.translate('vi', 'settings.langNotifWarnTitle'));
  } finally {
    expNotif.getAllScheduledNotificationsAsync = origGetAll;
  }
});

test('H2: Expo SDK 57 app.json includes CFBundleAllowMixedLocalizations, fallback iOS strings, and vi/en locales', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'));
  const infoPlist = appJson?.expo?.ios?.infoPlist;
  const locales = appJson?.expo?.locales;

  assert.equal(infoPlist?.CFBundleAllowMixedLocalizations, true);
  assert.ok(typeof infoPlist?.NSMicrophoneUsageDescription === 'string' && infoPlist.NSMicrophoneUsageDescription.length > 0);
  assert.ok(typeof infoPlist?.NSCameraUsageDescription === 'string' && infoPlist.NSCameraUsageDescription.length > 0);

  assert.ok(locales?.vi?.ios?.NSMicrophoneUsageDescription);
  assert.ok(locales?.vi?.ios?.NSCameraUsageDescription);
  assert.ok(locales?.en?.ios?.NSMicrophoneUsageDescription);
  assert.ok(locales?.en?.ios?.NSCameraUsageDescription);
});

test('H3: Timestamp zero is valid while null/undefined/NaN/Infinity/out-of-range return safe placeholder', () => {
  // Unix epoch 0 is accepted as a valid instant in both locales
  for (const lang of ['vi', 'en']) {
    assert.notEqual(i18nMod.formatTime(0, lang), '—');
    assert.notEqual(i18nMod.formatDate(0, lang), '—');
    assert.notEqual(i18nMod.formatDateTime(0, lang), '—');
    assert.notEqual(i18nMod.formatRelativeSessionTime(0, lang, 1_700_000_000_000), '—');
  }

  // Normal positive timestamp
  const posTs = Date.UTC(2026, 11, 10, 6, 30, 0);
  assert.ok(i18nMod.formatRelativeSessionTime(posTs, 'en', posTs).startsWith('Today '));
  assert.ok(i18nMod.formatRelativeSessionTime(posTs, 'vi', posTs).startsWith('Hôm nay '));

  // Invalid / non-finite / out-of-range values return '—'
  const invalidValues = [
    null,
    undefined,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    1e17,
    -1e17,
  ];
  for (const bad of invalidValues) {
    assert.equal(i18nMod.formatTime(bad, 'en'), '—');
    assert.equal(i18nMod.formatDate(bad, 'vi'), '—');
    assert.equal(i18nMod.formatDateTime(bad, 'en'), '—');
    assert.equal(i18nMod.formatRelativeSessionTime(bad, 'vi'), '—');
  }
});
