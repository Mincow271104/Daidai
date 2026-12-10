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
const fieldsMod = loadCompiled('src/constants/fields.js');
const topicsMod = loadCompiled('src/constants/topics.js');
const phrasesMod = loadCompiled('src/constants/phrases.js');
const offlinePhrasesMod = loadCompiled('src/constants/offlinePhrases.js');
const scenariosMod = loadCompiled('src/constants/scenarios.js');
const dialogueSummaryMod = loadCompiled('src/utils/dialogueSummary.js');
const similarityMod = loadCompiled('src/utils/similarity.js');
const backupMod = loadCompiled('src/services/backupService.js');
const analyticsRepoMod = loadCompiled('src/database/analyticsRepo.js');
const notifMod = loadCompiled('src/services/notifications.js');
const repo = loadCompiled('src/database/repository.js');

function collectLeaves(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      out[key] = v;
    } else if (v && typeof v === 'object') {
      Object.assign(out, collectLeaves(v, key));
    }
  }
  return out;
}

function extractPlaceholders(str) {
  return [...str.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
}

test('BL-01: Dictionary recursive key parity, placeholder parity, pluralization & non-silent fallback', () => {
  const viLeaves = collectLeaves(i18nMod.vi);
  const enLeaves = collectLeaves(i18nMod.en);

  const viKeys = Object.keys(viLeaves).sort();
  const enKeys = Object.keys(enLeaves).sort();

  assert.deepEqual(enKeys, viKeys, 'vi and en dictionaries must have 100% recursive key parity');
  assert.ok(viKeys.length > 150, `Expected comprehensive dictionary, got ${viKeys.length} keys`);

  for (const key of viKeys) {
    assert.ok(viLeaves[key].trim().length > 0, `Empty vi string at ${key}`);
    assert.ok(enLeaves[key].trim().length > 0, `Empty en string at ${key}`);
    assert.deepEqual(
      extractPlaceholders(enLeaves[key]),
      extractPlaceholders(viLeaves[key]),
      `Placeholder mismatch for key "${key}"`
    );
  }

  // Runtime output & English pluralization (0, 1, 2+)
  assert.equal(i18nMod.translate('vi', 'tabs.home'), 'Học tập');
  assert.equal(i18nMod.translate('en', 'tabs.home'), 'Learn');
  assert.equal(i18nMod.translatePlural('en', 'common.wordCount', 0), '0 words');
  assert.equal(i18nMod.translatePlural('en', 'common.wordCount', 1), '1 word');
  assert.equal(i18nMod.translatePlural('en', 'common.wordCount', 5), '5 words');
  assert.equal(i18nMod.translatePlural('vi', 'common.wordCount', 5), '5 từ');

  // Unknown key never silently falls back to Vietnamese under English mode
  const missingEn = i18nMod.translate('en', 'nonexistent.missing.key');
  assert.equal(missingEn, '[missing:en:nonexistent.missing.key]');
});

test('BL-02: App Language selector persistence, rapid selection, error honesty & notification sync', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();
  await store.getState().hydrate();
  assert.equal(store.getState().appLanguage, 'vi');

  let syncCalls = 0;
  const resEn = await localeSettingsMod.selectAppLanguageWithSync({
    next: 'en',
    setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
    syncNotifications: async () => { syncCalls += 1; },
  });
  assert.equal(resEn.ok, true);
  assert.equal(resEn.persisted, true);
  assert.equal(resEn.appLanguage, 'en');
  assert.equal(syncCalls, 1);
  assert.equal(await repo.getSetting('app_language'), 'en');

  // Cold restart retains 'en'
  store.getState().resetForTest();
  await store.getState().hydrate();
  assert.equal(store.getState().appLanguage, 'en');

  // Notification refresh failure does NOT roll back persisted App Language
  const resVi = await localeSettingsMod.selectAppLanguageWithSync({
    next: 'vi',
    setAppLanguage: (lang) => store.getState().setAppLanguage(lang),
    syncNotifications: async () => { throw new Error('NOTIF_REFRESH_ERR'); },
  });
  assert.equal(resVi.ok, true);
  assert.equal(resVi.persisted, true);
  assert.equal(resVi.appLanguage, 'vi');
  assert.ok(resVi.notificationSyncWarning?.includes('NOTIF_REFRESH_ERR'));
  assert.equal(await repo.getSetting('app_language'), 'vi');

  // Persistence failure leaves store intact and does NOT call syncNotifications
  let failedSyncCalls = 0;
  const resFail = await localeSettingsMod.selectAppLanguageWithSync({
    next: 'en',
    setAppLanguage: async () => ({
      ok: false,
      appLanguage: store.getState().appLanguage,
      persisted: false,
      error: 'DISK_FULL',
    }),
    syncNotifications: async () => { failedSyncCalls += 1; },
  });
  assert.equal(resFail.ok, false);
  assert.equal(resFail.persisted, false);
  assert.equal(resFail.appLanguage, 'vi');
  assert.equal(failedSyncCalls, 0);

  // Rapid concurrent selection settles deterministically
  const [p1, p2] = await Promise.all([
    store.getState().setAppLanguage('en'),
    store.getState().setAppLanguage('vi'),
  ]);
  assert.equal(p1.ok, true);
  assert.equal(p2.ok, true);
  const persistedVal = await repo.getSetting('app_language');
  assert.equal(store.getState().appLanguage, persistedVal);
});

test('BL-03: All 6 screens, App.tsx & localized components resolve every referenced translation key in vi & en', () => {
  const uiFiles = [
    'App.tsx',
    'src/screens/HomeScreen.tsx',
    'src/screens/VocabScreen.tsx',
    'src/screens/FieldScreen.tsx',
    'src/screens/QuestScreen.tsx',
    'src/screens/AiChatScreen.tsx',
    'src/screens/ConversationScreen.tsx',
    'src/components/ApiKeySettingsModal.tsx',
    'src/components/AnalyticsBackupModal.tsx',
    'src/components/DialogueModal.tsx',
    'src/components/QuestCard.tsx',
    'src/components/ConfirmCard.tsx',
    'src/components/WordContextModal.tsx',
    'src/components/FlashCard.tsx',
    'src/components/SpeakPractice.tsx',
    'src/components/NativeFeedbackModal.tsx',
    'src/components/TopicPickerModal.tsx',
    'src/components/MoveTopicModal.tsx',
    'src/components/FieldPickerModal.tsx',
    'src/components/OfflineNotice.tsx',
    'src/components/VoiceButton.tsx',
    'src/components/ClickableSentence.tsx',
  ];

  let totalKeyRefs = 0;
  for (const relPath of uiFiles) {
    const src = fs.readFileSync(path.join(projectRoot, relPath), 'utf8');
    assert.match(src, /useTranslation/, `${relPath} must subscribe to useTranslation()`);
    const matches = [...src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)].map((m) => m[1]);
    for (const key of matches) {
      totalKeyRefs += 1;
      const viVal = i18nMod.translate('vi', key);
      const enVal = i18nMod.translate('en', key);
      assert.equal(viVal.startsWith('[missing:'), false, `Missing vi key "${key}" in ${relPath}`);
      assert.equal(enVal.startsWith('[missing:'), false, `Missing en key "${key}" in ${relPath}`);
    }
  }
  assert.ok(totalKeyRefs > 100, `Expected > 100 UI translation key references, found ${totalKeyRefs}`);
});

test('BL-04: Static catalogs localize built-in labels by key while preserving IDs, Chinese/Pinyin & custom items', () => {
  // Fields
  assert.equal(fieldsMod.getFieldLabel('it', 'vi'), 'Công nghệ thông tin');
  assert.equal(fieldsMod.getFieldLabel('it', 'en'), 'Information Technology');
  assert.equal(
    fieldsMod.getFieldLabel('custom_semiconductor', 'en', [
      { key: 'custom_semiconductor', label: 'Bán dẫn TSMC', prompt: 'TSMC' },
    ]),
    'Bán dẫn TSMC'
  );

  // Topics: old Vietnamese SQLite label on built-in key must NOT leak into English mode
  assert.equal(
    topicsMod.getTopicLabel({ key: 'work', label: 'Công sở', is_default: true }, 'en'),
    'Workplace'
  );
  assert.equal(
    topicsMod.getTopicLabel({ key: 'custom_dorm', label: 'Ký túc xá', is_default: false }, 'en'),
    'Ký túc xá'
  );

  // Mascot phrases
  const enMascot = phrasesMod.getRandomPhrase('listening', 'en');
  assert.ok(enMascot.includes('DaiDai'));
  assert.equal(/[àáạảãâầấậẩẫăằắặẳẵđ]/i.test(enMascot), false);

  // Offline phrases: every entry has tw, pinyin, vi, en
  assert.equal(offlinePhrasesMod.OFFLINE_PHRASES.length, 56);
  for (const p of offlinePhrasesMod.OFFLINE_PHRASES) {
    assert.ok(p.tw && p.pinyin && p.vi && p.en, `Offline phrase ${p.id} missing fields`);
  }

  // Scenarios & roleplay summary
  assert.equal(scenariosMod.getScenarioTitle({ id: 'cafe', title: 'Gọi cà phê & trà sữa' }, 'en'), 'Ordering Coffee & Bubble Tea');
  assert.equal(scenariosMod.getScenarioTitle({ id: 'custom_1', title: 'Phỏng vấn TSMC' }, 'en'), 'Phỏng vấn TSMC');
  const builtInRoles = scenariosMod.getScenarioRoleLabel('Nhân viên quán trà sữa', 'Partner', 'en');
  assert.equal(builtInRoles, 'Tea Shop Staff');
  const customRole = scenariosMod.getScenarioRoleLabel('Quản lý xưởng', 'Partner', 'en');
  assert.equal(customRole, 'Quản lý xưởng');

  const enExpl = dialogueSummaryMod.getOptionExplanation(
    { tw: '好', pinyin: 'hǎo', vi: 'Tốt', en: 'Good', explanation: 'Giải thích tiếng Việt' },
    true,
    undefined,
    'en'
  );
  assert.equal(enExpl, i18nMod.translate('en', 'dialogueSummary.naturalExplanation'));
});

test('BL-05: UI service errors, similarity labels & analytics empty-state localize in vi & en', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  // Switch to English
  await store.getState().setAppLanguage('en');
  const invalidCheckEn = backupMod.validateBackupPayload('not-an-object');
  assert.equal(invalidCheckEn.valid, false);
  assert.equal(invalidCheckEn.error, 'Backup file is not a valid JSON object.');

  const simEn = similarityMod.calculateSimilarity('你好', '你好');
  assert.equal(simEn.tier, 'exact');
  assert.equal(simEn.label, 'Exact');

  const dashEn = await analyticsRepoMod.getAnalyticsDashboard('communication');
  assert.equal(dashEn.recommendation.reason, 'No vocabulary data in this scope yet.');

  // Switch back to Vietnamese
  await store.getState().setAppLanguage('vi');
  const invalidCheckVi = backupMod.validateBackupPayload('not-an-object');
  assert.equal(invalidCheckVi.error, 'Tệp sao lưu không đúng định dạng JSON đối tượng.');
  const simVi = similarityMod.calculateSimilarity('你好', '你好');
  assert.equal(simVi.label, 'Chuẩn');
});

test('BL-06: Date/time formatting explicitly follows App Language and handles invalid timestamps safely', () => {
  const fixedTs = Date.UTC(2026, 11, 10, 6, 30, 0); // deterministic UTC instant
  const viTime = i18nMod.formatTime(fixedTs, 'vi');
  const enTime = i18nMod.formatTime(fixedTs, 'en');
  assert.ok(viTime.length > 0 && viTime !== '—');
  assert.ok(enTime.length > 0 && enTime !== '—');

  const todayVi = i18nMod.formatRelativeSessionTime(fixedTs, 'vi', fixedTs);
  const todayEn = i18nMod.formatRelativeSessionTime(fixedTs, 'en', fixedTs);
  assert.ok(todayVi.startsWith('Hôm nay '));
  assert.ok(todayEn.startsWith('Today '));

  assert.ok(i18nMod.formatDateTime(0, 'en') !== '—');
  assert.equal(i18nMod.formatRelativeSessionTime(null, 'en'), '—');
  assert.equal(i18nMod.formatDate(Number.NaN, 'vi'), '—');
  assert.equal(i18nMod.formatDateTime(undefined, 'en'), '—');
  assert.equal(i18nMod.formatDateTime(Number.POSITIVE_INFINITY, 'en'), '—');
});

test('BL-07: Notifications localize in vi/en, preserve zh-TW/Pinyin, and only cancel DaiDai-managed types', async () => {
  await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  await repo.insertVocabulary({
    id: 'v_notif_1',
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

  mockState.scheduledNotifications = [
    { identifier: 'user_custom_alarm', content: { data: { type: 'user_custom' } } },
    { identifier: 'old_evening', content: { data: { type: 'evening_quest' } } },
  ];

  await store.getState().setAppLanguage('en');
  await notifMod.syncAllSmartNotifications();

  assert.equal(
    mockState.scheduledNotifications.some((n) => n.identifier === 'old_evening'),
    false,
    'Old DaiDai evening notification should be replaced'
  );
  assert.equal(
    mockState.scheduledNotifications.some((n) => n.identifier === 'user_custom_alarm'),
    true,
    'Must not cancel unrelated notifications'
  );
  assert.equal(
    mockState.scheduledNotifications.some((n) => n.content?.data?.type === 'test'),
    false,
    'Must not send test notification'
  );

  const morning = mockState.scheduledNotifications.find(
    (n) => n.content?.data?.type === 'morning_phrase'
  );
  assert.ok(morning, 'Morning phrase notification should be scheduled');
  assert.ok(morning.content.title.includes('morning'), `Expected English title, got: ${morning.content.title}`);
  assert.ok(morning.content.body.includes('快取'), 'Must preserve Traditional Chinese');
  assert.ok(morning.content.body.includes('kuài qǔ'), 'Must preserve Pinyin');

  // Switch back to Vietnamese and re-sync
  await store.getState().setAppLanguage('vi');
  await notifMod.syncAllSmartNotifications();
  const morningVi = mockState.scheduledNotifications.find(
    (n) => n.content?.data?.type === 'morning_phrase'
  );
  assert.ok(morningVi.content.title.includes('buổi sáng'));
});

test('BL-08: app.json configures supported Expo SDK 57 iOS locales for vi and en', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(projectRoot, 'app.json'), 'utf8'));
  const locales = appJson?.expo?.locales;
  assert.ok(locales?.vi?.ios?.NSMicrophoneUsageDescription);
  assert.ok(locales?.vi?.ios?.NSCameraUsageDescription);
  assert.ok(locales?.en?.ios?.NSMicrophoneUsageDescription);
  assert.ok(locales?.en?.ios?.NSCameraUsageDescription);
});

test('BL-09: Switching vi -> en -> vi preserves all learning & user-generated tables untouched', async () => {
  const { db } = await resetTestDatabase();
  const store = localeStoreMod.useLocaleStore;
  store.getState().resetForTest();

  await repo.insertVocabulary({
    id: 'v_pres_1',
    original_term: 'Pipeline',
    tw_term: '管線',
    tw_traditional: '管線',
    pinyin: 'guǎn xiàn',
    vi: 'Đường ống xử lý',
    context_sentence: '管線正常運作',
    captured_at: Date.now(),
    scope: 'domain',
    kind: 'term',
    topic: 'it',
  });
  await repo.createUserTopic('Ký túc xá', undefined, 'communication');
  await repo.createAiChatSession('Custom Session');

  const tables = [
    'vocabulary',
    'fsrs_state',
    'quest_history',
    'conversation_sessions',
    'conversation_messages',
    'ai_chat_sessions',
    'ai_chat_messages',
    'ai_chat_feedback',
    'user_topics',
  ];

  const snapshot = async () => {
    const res = {};
    for (const tbl of tables) {
      res[tbl] = await db.getAllAsync(`SELECT * FROM ${tbl}`);
    }
    return res;
  };

  const before = await snapshot();
  await store.getState().setAppLanguage('en');
  await store.getState().setAppLanguage('vi');
  const after = await snapshot();

  assert.deepEqual(after, before);
  const uv = await db.getFirstAsync('PRAGMA user_version;');
  assert.equal(uv?.user_version, 3);
});
