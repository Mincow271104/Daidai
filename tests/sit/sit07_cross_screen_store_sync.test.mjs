import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  mockState,
  projectRoot,
} from './helpers.mjs';

compileSitModules();

test('SIT-07: Cross-screen store synchronization (custom fields, vocab mutations, deletion & post-restore hydration + notifications)', async () => {
  const { db } = await resetTestDatabase();
  const repo = loadCompiled('src/database/repository.js');
  const backup = loadCompiled('src/services/backupService.js');
  const notifs = loadCompiled('src/services/notifications.js');
  const { useFieldStore } = loadCompiled('src/store/fieldStore.js');
  const { useVocabularyStore } = loadCompiled('src/store/vocabularyStore.js');
  const { getField } = loadCompiled('src/constants/fields.js');

  // 1. Custom field creation + active field persistence + cache hydration via useFieldStore
  const createdField = await repo.addUserCustomField('FinTech TW');
  await useFieldStore.getState().setField(createdField.key);
  assert.equal(useFieldStore.getState().field, createdField.key);
  assert.equal(getField(createdField.key).label, 'FinTech TW');

  // 2. Save vocabulary + delete + verify store reflects changes when synchronized
  const item = await repo.insertVocabulary({
    original_term: 'Settlement',
    tw_term: '清算',
    tw_traditional: '清算',
    pinyin: 'qīng suàn',
    category: createdField.key,
    context_sentence: 'T+1 清算',
    scope: 'domain',
    kind: 'term',
    topic: `d_${createdField.key}`,
  });
  await useVocabularyStore.getState().loadVocabulary();
  await useVocabularyStore.getState().loadStats();
  assert.equal(useVocabularyStore.getState().vocabulary.some((v) => v.id === item.id), true);

  await repo.deleteVocabulary(item.id);
  await useVocabularyStore.getState().loadVocabulary();
  await useVocabularyStore.getState().loadStats();
  assert.equal(useVocabularyStore.getState().vocabulary.some((v) => v.id === item.id), false);

  // Re-insert so backup has data, then export
  const item2 = await repo.insertVocabulary({
    original_term: 'Settlement',
    tw_term: '清算',
    tw_traditional: '清算',
    pinyin: 'qīng suàn',
    category: createdField.key,
    context_sentence: 'T+1 清算',
    scope: 'domain',
    kind: 'term',
    topic: `d_${createdField.key}`,
  });
  await repo.setSetting('notif_morning_enabled', '0');
  await repo.setSetting('quest_time', '21:45');
  const exported = await backup.exportBackupPayloadWithDb(db, '1.0.0', 1_700_000_000_000);

  // 3. Reset to fresh device DB + stale initial store state -> restore -> hydrate stores + resync notifications
  await resetTestDatabase();
  await useFieldStore.getState().load();
  await useVocabularyStore.getState().loadVocabulary();
  assert.equal(useFieldStore.getState().field, 'daily');
  assert.equal(useVocabularyStore.getState().vocabulary.length, 0);

  await backup.restoreBackupPayloadWithDb(mockState.dbAdapter, exported, () => 'restored_1');
  await useFieldStore.getState().load();
  await useVocabularyStore.getState().loadVocabulary();
  await useVocabularyStore.getState().loadStats();
  await notifs.syncAllSmartNotifications();

  assert.equal(useFieldStore.getState().field, createdField.key, 'FieldStore must hydrate restored active custom field');
  assert.equal(getField(useFieldStore.getState().field).label, 'FinTech TW', 'Custom field label must resolve immediately after restore');
  assert.equal(useVocabularyStore.getState().vocabulary.some((v) => v.id === item2.id), true);
  assert.equal(
    mockState.scheduledNotifications.some((n) => n.content?.data?.type === 'morning_phrase'),
    false,
    'Disabled morning notification from backup must be honored after resync'
  );
  const restoredEveningNotif = mockState.scheduledNotifications.find((n) => n.content?.data?.type === 'evening_quest');
  assert.ok(restoredEveningNotif, 'evening_quest notification must schedule after restore');
  assert.equal(restoredEveningNotif.trigger.date.getHours(), 21);
  assert.equal(restoredEveningNotif.trigger.date.getMinutes(), 45);

  // 4. Static screen wiring verification preventing regressions in Home, Field, Conversation, AiChat, Vocab, Quest
  const readScreen = (f) => fs.readFileSync(path.join(projectRoot, 'src', 'screens', f), 'utf8');
  assert.ok(readScreen('HomeScreen.tsx').includes('useIsFocused'));
  assert.ok(readScreen('FieldScreen.tsx').includes('useIsFocused'));
  assert.ok(readScreen('ConversationScreen.tsx').includes('useVocabularyStore'));
  assert.ok(readScreen('AiChatScreen.tsx').includes('useVocabularyStore'));
  assert.ok(readScreen('VocabScreen.tsx').includes('useVocabularyStore'));
  const questSrc = readScreen('QuestScreen.tsx');
  assert.ok(questSrc.includes('useFieldStore.getState().load()') && questSrc.includes('syncAllSmartNotifications'));
});
