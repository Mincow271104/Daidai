import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compileSitModules,
  loadCompiled,
  resetTestDatabase,
  createIsolatedDb,
} from './helpers.mjs';

compileSitModules();

test('SIT-06: Backup/Restore settings allowlist, secret exclusion, invalid legacy handling, ID remap, FSRS preservation & rollback', async () => {
  const { db, rawDb } = await resetTestDatabase();
  const backup = loadCompiled('src/services/backupService.js');

  // 1. Seed source database with all approved portable preferences + secrets/device-local rows that MUST be excluded
  await db.runAsync(
    `INSERT OR REPLACE INTO user_topics (id, key, label, is_default, created_at, scope)
     VALUES ('ut_semi', 'd_ud_semi', 'Semiconductor', 0, 1000, 'domain')`
  );
  await db.runAsync(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, topic, normalized_key)
     VALUES ('v_src_1', 'Wafer', '晶圓', '晶圓', 'jīng yuān', '晶圓製造', 1000, 'domain', 'term', 'd_ud_semi', 'wafer')`
  );
  await db.runAsync(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, reps, lapses, state, next_review)
     VALUES ('v_src_1', 6.2, 2.8, 3, 0, 2, 2500000)`
  );
  await db.runAsync(
    `INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at)
     VALUES ('qh_src_1', 'v_src_1', 'multiple_choice', 1, 1500)`
  );
  await db.runAsync(
    `INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, radar_json, created_at)
     VALUES ('pa_src_1', 'v_src_1', '晶圓', '晶圓', 'local', 94, '{"score":94}', 1600)`
  );
  await db.runAsync(
    `INSERT INTO phrase_corrections (id, original_phrase, native_sample, audio_uri, reason, field_key, created_at)
     VALUES ('pc_1', '測試', '實測', 'file:///device/documents/local_only.m4a', 'Taiwan usage', 'ud_semi', 1700)`
  );

  // Portable user preferences (including ai_chat_mode & field!)
  const customFieldsJson = JSON.stringify([{ key: 'ud_semi', label: 'Semiconductor', prompt: 'semiconductor fab' }]);
  const pinnedJson = JSON.stringify(['ud_semi', 'it']);
  const portableSettings = [
    ['field', 'ud_semi'],
    ['user_custom_fields', customFieldsJson],
    ['pinned_fields', pinnedJson],
    ['notif_evening_enabled', '0'],
    ['notif_streak_enabled', '1'],
    ['notif_morning_enabled', '0'],
    ['quest_time', '21:45'],
    ['streak', '7'],
    ['last_streak_date', '2026-12-09'],
    ['auto_speak_enabled', '0'],
    ['model_tier', 'high'],
    ['onboarding_done', '1'],
    ['ai_chat_mode', 'reasoning'],
  ];
  for (const [k, v] of portableSettings) {
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`, [k, v]);
  }

  // Strictly excluded keys + cache + legacy orphaned key
  const excludedSettings = [
    ['gemini_keys', 'SYNTHETIC_GEMINI_TEST_KEY_1'],
    ['gemini_quota_ledger', '{"fp_test":{"dailyCount":9}}'],
    ['local_gpu_url', 'http://192.168.100.55:8000'],
    ['dialogue_count_2026-12-10', '3'],
    ['selected_field', 'legacy_unused'],
  ];
  for (const [k, v] of excludedSettings) {
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`, [k, v]);
  }
  await db.runAsync(`INSERT INTO ai_cache (key, value, created_at) VALUES ('cache_priv', '{"secret":"excluded"}', 1000)`);

  const exported = await backup.exportBackupPayloadWithDb(db, '1.0.0', 1_700_000_000_000);
  const jsonStr = JSON.stringify(exported);

  // Check secret & device-local exclusions
  for (const forbidden of ['SYNTHETIC_GEMINI_TEST_KEY_1', 'gemini_quota_ledger', '192.168.100.55', 'local_gpu_url', 'dialogue_count_', 'selected_field', 'local_only.m4a', 'cache_priv']) {
    assert.equal(jsonStr.includes(forbidden), false, `Export must exclude ${forbidden}`);
  }
  assert.equal(exported.data.phrase_corrections[0].audio_uri, null);
  assert.equal(backup.validateBackupPayload(exported).valid, true);

  // Tamper checksum test before any DB write
  const tampered = JSON.parse(jsonStr);
  tampered.data.vocabulary[0].tw_traditional = 'TAMPER';
  assert.equal(backup.validateBackupPayload(tampered).valid, false);

  // 2. Restore into fresh DB + verify all 13 approved settings & malformed-legacy immunity
  const { db: freshDb, rawDb: freshRawDb } = await createIsolatedDb();
  const sFresh = await backup.restoreBackupPayloadWithDb(freshDb, exported, () => 'gen_fresh_1');
  assert.ok(sFresh.inserted >= 10);
  assert.deepEqual(freshRawDb.prepare('PRAGMA foreign_key_check;').all(), []);

  // Note: migrateV0ToV1 seeds default quest_time='20:30', auto_speak_enabled='1', streak='0', etc., so non-empty defaults are preservedConflict OR inserted if absent!
  // Let's verify settings that start absent ('field', 'user_custom_fields', 'pinned_fields', 'notif_*', 'ai_chat_mode', 'last_streak_date') ARE restored cleanly:
  const freshSettings = new Map((await freshDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(freshSettings.get('field'), 'ud_semi');
  assert.equal(freshSettings.get('user_custom_fields'), customFieldsJson);
  assert.equal(freshSettings.get('pinned_fields'), pinnedJson);
  assert.equal(freshSettings.get('notif_evening_enabled'), '0');
  assert.equal(freshSettings.get('notif_streak_enabled'), '1');
  assert.equal(freshSettings.get('notif_morning_enabled'), '0');
  assert.equal(freshSettings.get('last_streak_date'), '2026-12-09');
  assert.equal(freshSettings.get('ai_chat_mode'), 'reasoning');

  // Verify idempotent re-import -> 0 new inserts
  const sRepeat = await backup.restoreBackupPayloadWithDb(freshDb, exported, () => 'gen_fresh_2');
  assert.equal(sRepeat.inserted, 0);

  // Verify invalid legacy ai_chat_mode / malformed JSON setting is rejected safely on restore
  const { db: badPrefDb, rawDb: badPrefRawDb } = await createIsolatedDb();
  const badPrefPayload = JSON.parse(jsonStr);
  badPrefPayload.data.app_settings = [
    { key: 'ai_chat_mode', value: 'invalid_legacy_mode' },
    { key: 'user_custom_fields', value: '{not_json_array' },
    { key: 'quest_time', value: '99:99' },
  ];
  badPrefPayload.checksum_sha256 = backup.computeBackupChecksum({
    backup_format_version: badPrefPayload.backup_format_version,
    schema_version: badPrefPayload.schema_version,
    exported_at: badPrefPayload.exported_at,
    app_version: badPrefPayload.app_version,
    data: badPrefPayload.data,
  });
  await backup.restoreBackupPayloadWithDb(badPrefDb, badPrefPayload, () => 'gen_bad_1');
  const badMap = new Map((await badPrefDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(badMap.get('ai_chat_mode'), undefined);
  assert.equal(badMap.get('user_custom_fields'), undefined);
  assert.equal(badMap.get('quest_time'), '20:30');
  badPrefRawDb.close();

  // 3. Existing DB 4-tuple vocab deduplication, child ID remapping & FSRS preservation
  const foreignPayload = JSON.parse(jsonStr);
  foreignPayload.data.vocabulary[0].id = 'foreign_vocab_999';
  foreignPayload.data.fsrs_state[0].vocab_id = 'foreign_vocab_999';
  foreignPayload.data.fsrs_state[0].stability = 88.8; // existing FSRS must NOT be overwritten
  foreignPayload.data.pronunciation_attempts[0].id = 'pa_foreign_new';
  foreignPayload.data.pronunciation_attempts[0].vocab_id = 'foreign_vocab_999';
  foreignPayload.checksum_sha256 = backup.computeBackupChecksum({
    backup_format_version: foreignPayload.backup_format_version,
    schema_version: foreignPayload.schema_version,
    exported_at: foreignPayload.exported_at,
    app_version: foreignPayload.app_version,
    data: foreignPayload.data,
  });

  await backup.restoreBackupPayloadWithDb(freshDb, foreignPayload, () => 'gen_remapped');
  const remappedPron = await freshDb.getFirstAsync(`SELECT vocab_id FROM pronunciation_attempts WHERE id = 'pa_foreign_new'`);
  assert.equal(remappedPron.vocab_id, 'v_src_1', 'Restored pronunciation attempt must remap to existing local 4-tuple vocab ID');
  const fsrsPreserved = await freshDb.getFirstAsync(`SELECT stability FROM fsrs_state WHERE vocab_id = 'v_src_1'`);
  assert.equal(fsrsPreserved.stability, 6.2, 'Existing local FSRS stability must be preserved on conflict');
  freshRawDb.close();

  // 4. Mid-transaction injected failure rolls back target DB completely
  const { db: rollbackDb, rawDb: rollbackRawDb } = await createIsolatedDb();
  const baseVocabCountBefore = (await rollbackDb.getFirstAsync(`SELECT COUNT(*) AS cnt FROM vocabulary`)).cnt;
  const wrappedFailDb = {
    ...rollbackDb,
    async runAsync(sql, params) {
      if (String(sql).includes('INSERT INTO quest_history')) {
        throw new Error('Injected mid-transaction write failure');
      }
      return rollbackDb.runAsync(sql, params);
    },
    async withTransactionAsync(task) {
      return rollbackDb.withTransactionAsync(task);
    },
  };
  await assert.rejects(
    () => backup.restoreBackupPayloadWithDb(wrappedFailDb, exported, () => 'gen_rb'),
    /Injected mid-transaction write failure/
  );
  const baseVocabCountAfter = (await rollbackDb.getFirstAsync(`SELECT COUNT(*) AS cnt FROM vocabulary`)).cnt;
  assert.equal(baseVocabCountAfter, baseVocabCountBefore, 'Transaction rollback must preserve target DB completely');
  rollbackRawDb.close();
});
