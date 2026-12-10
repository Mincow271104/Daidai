import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  projectRoot,
} from './sit/helpers.mjs';

compileSitModules();

function readSrc(relPath) {
  return fs.readFileSync(path.join(projectRoot, relPath), 'utf8');
}

test('UX-P1-A & D: Semantic tokens and >=4.5:1 contrast across ClickableSentence callers', () => {
  const {
    COLORS,
    getContrastRatio,
    resolveSelectedTextColor,
  } = loadCompiled('src/theme/tokens.js');

  // Verify core required color roles exist and are valid hex literals
  const requiredRoles = [
    'canvas',
    'surface',
    'surfaceSubtle',
    'surfaceMuted',
    'border',
    'borderSubtle',
    'textPrimary',
    'textSecondary',
    'textMuted',
    'textPlaceholder',
    'primary',
    'primaryPressed',
    'primarySoft',
    'primaryBorder',
    'success',
    'successDark',
    'successSoft',
    'warning',
    'danger',
  ];
  for (const role of requiredRoles) {
    assert.match(COLORS[role], /^#[0-9A-Fa-f]{6}$/, `Missing/invalid token for ${role}`);
  }

  // Verify all supported ClickableSentence highlight backgrounds produce >= 4.5:1 contrast
  const supportedPairs = [
    { name: 'Home / AiChat / FlashCard / ConfirmCard (#EEF2FF)', bg: '#EEF2FF' },
    { name: 'Conversation Me (#E0E7FF)', bg: '#E0E7FF' },
    { name: 'Conversation Partner (#D1FAE5)', bg: '#D1FAE5' },
    { name: 'ConfirmCard Natural (#FEF3C7)', bg: '#FEF3C7' },
    { name: 'Default dark indigo (#4F46E5)', bg: COLORS.primaryPressed },
    { name: 'Arbitrary fallback indigo (#6366F1)', bg: COLORS.primary },
  ];

  for (const pair of supportedPairs) {
    const fg = resolveSelectedTextColor(pair.bg);
    const ratio = getContrastRatio(fg, pair.bg);
    assert.ok(
      ratio >= 4.5,
      `${pair.name}: resolved ${fg} on ${pair.bg} only achieved ${ratio.toFixed(2)}:1 (< 4.5:1)`
    );
  }

  // Explicit override must be honored
  assert.equal(resolveSelectedTextColor('#EEF2FF', '#0F172A'), '#0F172A');

  // Verify ClickableSentence source wiring & absence of unreadable static white-on-pastel class
  const csSource = readSrc('src/components/ClickableSentence.tsx');
  assert.ok(
    csSource.includes('resolveSelectedTextColor(highlightColor, selectedTextColor)'),
    'ClickableSentence must compute selected text color cleanly'
  );
  assert.ok(
    csSource.includes('isSelected && { color: resolvedSelectedTextColor }'),
    'ClickableSentence must apply resolvedSelectedTextColor when selected'
  );
  assert.equal(
    csSource.includes('charTextSelected:'),
    false,
    'Static white charTextSelected style must be removed'
  );

  // All 5 caller components/screens continue rendering ClickableSentence
  for (const caller of [
    'src/screens/HomeScreen.tsx',
    'src/screens/ConversationScreen.tsx',
    'src/screens/AiChatScreen.tsx',
    'src/components/FlashCard.tsx',
    'src/components/ConfirmCard.tsx',
  ]) {
    assert.ok(readSrc(caller).includes('<ClickableSentence'), `${caller} must retain ClickableSentence`);
  }

  // PO-UX-05: Preserve emerald #10B981 capture CTA on Home VoiceButton & QuestScreen start button
  assert.ok(readSrc('src/components/VoiceButton.tsx').includes('#10B981'), 'VoiceButton emerald CTA must stay intact');
  assert.ok(readSrc('src/screens/QuestScreen.tsx').includes('#10B981'), 'QuestScreen start CTA must stay intact');
});

test('UX-P1-B: OfflineNotice top inset calculation and uniform SafeAreaView edges across 6 tabs', () => {
  const { computeOfflineNoticePadding } = loadCompiled('src/theme/tokens.js');

  assert.deepEqual(computeOfflineNoticePadding(0, 0, 0), {
    paddingTop: 6,
    paddingBottom: 6,
    paddingLeft: 16,
    paddingRight: 16,
  });
  assert.deepEqual(computeOfflineNoticePadding(47, 0, 0), {
    paddingTop: 53,
    paddingBottom: 6,
    paddingLeft: 16,
    paddingRight: 16,
  });
  assert.deepEqual(computeOfflineNoticePadding(59, 44, 44), {
    paddingTop: 65,
    paddingBottom: 6,
    paddingLeft: 44,
    paddingRight: 44,
  });
  assert.deepEqual(computeOfflineNoticePadding(-5, Number.NaN, 10), {
    paddingTop: 6,
    paddingBottom: 6,
    paddingLeft: 16,
    paddingRight: 16,
  });

  const offlineSrc = readSrc('src/components/OfflineNotice.tsx');
  assert.ok(offlineSrc.includes('useSafeAreaInsets'), 'OfflineNotice must read useSafeAreaInsets()');
  assert.ok(offlineSrc.includes('computeOfflineNoticePadding'), 'OfflineNotice must apply computeOfflineNoticePadding()');

  const tabScreens = [
    'src/screens/ConversationScreen.tsx',
    'src/screens/AiChatScreen.tsx',
    'src/screens/HomeScreen.tsx',
    'src/screens/VocabScreen.tsx',
    'src/screens/QuestScreen.tsx',
    'src/screens/FieldScreen.tsx',
  ];
  for (const screen of tabScreens) {
    const src = readSrc(screen);
    assert.ok(
      src.includes("from 'react-native-safe-area-context'"),
      `${screen} must import SafeAreaView from react-native-safe-area-context`
    );
    assert.ok(
      src.includes("edges={['top', 'left', 'right']}"),
      `${screen} must set edges={['top', 'left', 'right']} to avoid bottom double padding`
    );
  }

  // PO-UX-01: Default initial tab stays Conversation (no initialRouteName="Home")
  const appSrc = readSrc('App.tsx');
  assert.equal(appSrc.includes('initialRouteName="Home"'), false, 'Default tab must remain Conversation');
  assert.ok(appSrc.includes('<OfflineNotice />'), 'OfflineNotice remains mounted in App.tsx');
});

test('UX-P1-C & PO-UX-04: Live quest_time readback (read-only) matches notification parser and backup restore', async () => {
  const { db, rawDb } = await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const { parseQuestTime, formatQuestTimeLabel } = loadCompiled('src/services/notifications.js');
  const { exportBackupPayloadWithDb, restoreBackupPayloadWithDb } = loadCompiled('src/services/backupService.js');

  // 1. Seeded default from SQLite v3 migration
  const defaultSetting = await repo.getSetting('quest_time');
  assert.equal(defaultSetting, '20:30');
  assert.equal(formatQuestTimeLabel(defaultSetting), '20:30');

  // 2. Custom persisted quest_time
  await repo.setSetting('quest_time', '21:45');
  assert.equal(formatQuestTimeLabel(await repo.getSetting('quest_time')), '21:45');

  // 3. Single-digit hour & fallback parity with parseQuestTime()
  assert.equal(formatQuestTimeLabel('8:05'), '08:05');
  assert.deepEqual(parseQuestTime('bad-time'), { hour: 20, minute: 30 });
  assert.equal(formatQuestTimeLabel('bad-time'), '20:30');
  assert.equal(formatQuestTimeLabel(null), '20:30');

  // 4. Backup restore round-trip updates quest_time readback without touching DB schema
  await repo.setSetting('quest_time', '19:15');
  const exported = await exportBackupPayloadWithDb(db);
  await repo.setSetting('quest_time', '20:30');
  await restoreBackupPayloadWithDb(db, exported);
  assert.equal(formatQuestTimeLabel(await repo.getSetting('quest_time')), '19:15');

  // 5. Source verification on ApiKeySettingsModal: dynamic readback, read-only (PO-UX-04)
  const settingsModalSrc = readSrc('src/components/ApiKeySettingsModal.tsx');
  assert.ok(settingsModalSrc.includes("getSetting('quest_time')"), 'Modal must read quest_time via getSetting');
  assert.ok(settingsModalSrc.includes('formatQuestTimeLabel'), 'Modal must format via notifications helper');
  assert.ok(settingsModalSrc.includes('questTimeDisplay'), 'Modal must render dynamic questTimeDisplay');
  assert.equal(settingsModalSrc.includes('(20:30)'), false, 'Hardcoded (20:30) label must be removed');
  assert.equal(
    /setSetting\(\s*['"]quest_time['"]/.test(settingsModalSrc),
    false,
    'PO-UX-04 forbids adding any quest_time editor in Settings'
  );
  rawDb.close();
});
