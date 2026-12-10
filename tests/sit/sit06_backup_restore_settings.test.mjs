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

  // 2. [A1] Fresh DB seeded defaults MUST be overwritten by valid incoming backup values (all 13 portable keys)
  const { db: freshDb, rawDb: freshRawDb } = await createIsolatedDb();
  const seededBefore = new Map((await freshDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(seededBefore.get('quest_time'), '20:30');
  assert.equal(seededBefore.get('streak'), '0');
  assert.equal(seededBefore.get('onboarding_done'), '0');
  assert.equal(seededBefore.get('auto_speak_enabled'), '1');
  assert.equal(seededBefore.get('model_tier'), 'medium');

  const sFresh = await backup.restoreBackupPayloadWithDb(freshDb, exported, () => 'gen_fresh_1');
  assert.ok(sFresh.inserted >= 6);
  assert.equal(sFresh.overwrittenSettings, 5, 'Expected the 5 non-empty seeded defaults to be explicitly overwritten');
  assert.deepEqual(freshRawDb.prepare('PRAGMA foreign_key_check;').all(), []);

  const freshSettings = new Map((await freshDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(freshSettings.get('field'), 'ud_semi');
  assert.equal(freshSettings.get('user_custom_fields'), customFieldsJson);
  assert.equal(freshSettings.get('pinned_fields'), pinnedJson);
  assert.equal(freshSettings.get('notif_evening_enabled'), '0');
  assert.equal(freshSettings.get('notif_streak_enabled'), '1');
  assert.equal(freshSettings.get('notif_morning_enabled'), '0');
  assert.equal(freshSettings.get('quest_time'), '21:45');
  assert.equal(freshSettings.get('streak'), '7');
  assert.equal(freshSettings.get('last_streak_date'), '2026-12-09');
  assert.equal(freshSettings.get('auto_speak_enabled'), '0');
  assert.equal(freshSettings.get('model_tier'), 'high');
  assert.equal(freshSettings.get('onboarding_done'), '1');
  assert.equal(freshSettings.get('ai_chat_mode'), 'reasoning');

  // [A5] Verify idempotent re-import -> 0 new inserts AND 0 overwritten settings
  const sRepeat = await backup.restoreBackupPayloadWithDb(freshDb, exported, () => 'gen_fresh_2');
  assert.equal(sRepeat.inserted, 0);
  assert.equal(sRepeat.overwrittenSettings, 0);

  // [A2] Existing user-setting overwrite: target has valid differing user preferences -> backup wins
  const { db: existingUserDb, rawDb: existingUserRawDb } = await createIsolatedDb();
  await existingUserDb.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('field', 'it'), ('ai_chat_mode', 'flash'), ('quest_time', '19:00'), ('notif_evening_enabled', '1')`);
  const sUserOverwrite = await backup.restoreBackupPayloadWithDb(existingUserDb, exported, () => 'gen_user_ow');
  assert.ok(sUserOverwrite.overwrittenSettings >= 4);
  const existingAfter = new Map((await existingUserDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(existingAfter.get('field'), 'ud_semi');
  assert.equal(existingAfter.get('ai_chat_mode'), 'reasoning');
  assert.equal(existingAfter.get('quest_time'), '21:45');
  assert.equal(existingAfter.get('notif_evening_enabled'), '0');

  // [A3] Legacy / partial backup: omitted keys retain local values
  const partialPayload = JSON.parse(jsonStr);
  partialPayload.data.app_settings = [{ key: 'field', value: 'medical' }];
  partialPayload.checksum_sha256 = backup.computeBackupChecksum({
    backup_format_version: partialPayload.backup_format_version,
    schema_version: partialPayload.schema_version,
    exported_at: partialPayload.exported_at,
    app_version: partialPayload.app_version,
    data: partialPayload.data,
  });
  await backup.restoreBackupPayloadWithDb(existingUserDb, partialPayload, () => 'gen_partial');
  const partialAfter = new Map((await existingUserDb.getAllAsync(`SELECT key, value FROM app_settings`)).map((r) => [r.key, r.value]));
  assert.equal(partialAfter.get('field'), 'medical');
  assert.equal(partialAfter.get('ai_chat_mode'), 'reasoning', 'Omitted ai_chat_mode must preserve local value');
  assert.equal(partialAfter.get('quest_time'), '21:45', 'Omitted quest_time must preserve local value');
  existingUserRawDb.close();

  // [A4] Invalid incoming & unknown keys preserve target's existing valid values cleanly
  const { db: badPrefDb, rawDb: badPrefRawDb } = await createIsolatedDb();
  await badPrefDb.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('ai_chat_mode', 'flash'), ('user_custom_fields', '[{"key":"ud_keep","label":"Keep","prompt":"keep"}]')`);
  const badPrefPayload = JSON.parse(jsonStr);
  badPrefPayload.data.app_settings = [
    { key: 'ai_chat_mode', value: 'invalid_legacy_mode' },
    { key: 'user_custom_fields', value: '{not_json_array' },
    { key: 'quest_time', value: '99:99' },
    { key: 'unknown_evil_key', value: 'should_not_persist' },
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
  assert.equal(badMap.get('ai_chat_mode'), 'flash');
  assert.equal(badMap.get('user_custom_fields'), '[{"key":"ud_keep","label":"Keep","prompt":"keep"}]');
  assert.equal(badMap.get('quest_time'), '20:30');
  assert.equal(badMap.get('unknown_evil_key'), undefined);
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

test('SIT-06B: last_streak_date empty sentinel, missing/null guard & strict Gregorian calendar validation', async () => {
  const backup = loadCompiled('src/services/backupService.js');

  const makePayloadWithSettings = (appSettings) => {
    const base = {
      backup_format_version: 1,
      schema_version: 3,
      exported_at: 1_700_000_000_000,
      app_version: '1.0.0',
      data: {
        user_topics: [],
        vocabulary: [],
        fsrs_state: [],
        quest_history: [],
        conversation_sessions: [],
        conversation_messages: [],
        custom_scenarios: [],
        phrase_corrections: [],
        ai_chat_sessions: [],
        ai_chat_messages: [],
        ai_chat_feedback: [],
        pronunciation_attempts: [],
        app_settings: appSettings,
      },
    };
    return {
      ...base,
      checksum_sha256: backup.computeBackupChecksum(base),
    };
  };

  // 1. Explicit unset sentinel '' overwrites non-empty destination date and increments overwrittenSettings
  {
    const { db, rawDb } = await createIsolatedDb();
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_streak_date', '2026-12-09')`);
    const summary = await backup.restoreBackupPayloadWithDb(
      db,
      makePayloadWithSettings([{ key: 'last_streak_date', value: '' }]),
      () => 'id_sentinel'
    );
    const row = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'last_streak_date'`);
    assert.equal(row.value, '');
    assert.equal(summary.overwrittenSettings, 1);
    rawDb.close();
  }

  // 2. Null or missing value property is rejected; preserves destination date
  for (const badRow of [{ key: 'last_streak_date', value: null }, { key: 'last_streak_date' }]) {
    const { db, rawDb } = await createIsolatedDb();
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_streak_date', '2026-12-09')`);
    const summary = await backup.restoreBackupPayloadWithDb(
      db,
      makePayloadWithSettings([badRow]),
      () => 'id_null_missing'
    );
    const row = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'last_streak_date'`);
    assert.equal(row.value, '2026-12-09');
    assert.equal(summary.overwrittenSettings, 0);
    rawDb.close();
  }

  // 3. Valid ordinary date and valid leap day overwrite differing destination date
  for (const validDate of ['2026-12-09', '2024-02-29']) {
    const { db, rawDb } = await createIsolatedDb();
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_streak_date', '2023-01-01')`);
    const summary = await backup.restoreBackupPayloadWithDb(
      db,
      makePayloadWithSettings([{ key: 'last_streak_date', value: validDate }]),
      () => 'id_valid_date'
    );
    const row = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'last_streak_date'`);
    assert.equal(row.value, validDate);
    assert.equal(summary.overwrittenSettings, 1);
    rawDb.close();
  }

  // 4. Impossible calendar dates, century non-leap year & wrong format / whitespace preserve destination date
  const invalidDates = [
    '2026-99-99',
    '2026-02-30',
    '2025-02-29',
    '1900-02-29',
    '2026-2-09',
    '2026-12-09 ',
    ' 2026-12-09',
    '   ',
  ];
  for (const badDate of invalidDates) {
    const { db, rawDb } = await createIsolatedDb();
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_streak_date', '2026-12-09')`);
    const summary = await backup.restoreBackupPayloadWithDb(
      db,
      makePayloadWithSettings([{ key: 'last_streak_date', value: badDate }]),
      () => 'id_invalid_date'
    );
    const row = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'last_streak_date'`);
    assert.equal(row.value, '2026-12-09', `Invalid date "${badDate}" must be rejected`);
    assert.equal(summary.overwrittenSettings, 0);
    rawDb.close();
  }

  // 5. Omitted legacy key preserves destination date
  {
    const { db, rawDb } = await createIsolatedDb();
    await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('last_streak_date', '2026-12-09')`);
    const summary = await backup.restoreBackupPayloadWithDb(
      db,
      makePayloadWithSettings([]),
      () => 'id_omitted'
    );
    const row = await db.getFirstAsync(`SELECT value FROM app_settings WHERE key = 'last_streak_date'`);
    assert.equal(row.value, '2026-12-09');
    assert.equal(summary.overwrittenSettings, 0);
    rawDb.close();
  }
});
