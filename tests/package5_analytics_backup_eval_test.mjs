import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-pkg5-test-'));

execFileSync(
  process.execPath,
  [
    path.join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc'),
    '--ignoreConfig',
    '--outDir',
    outDir,
    '--module',
    'commonjs',
    '--target',
    'es2022',
    '--esModuleInterop',
    '--skipLibCheck',
    'src/utils/keyFingerprint.ts',
    'src/utils/vocabNormalize.ts',
    'src/utils/similarity.ts',
    'src/constants/offlinePhrases.ts',
    'src/constants/topics.ts',
    'src/constants/fields.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/database/analyticsRepo.ts',
    'src/database/pronunciationRepo.ts',
    'src/services/feedbackRelevance.ts',
    'src/services/backupService.ts',
    'src/services/diagnostics.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/conversationContext.ts',
    'src/services/modelCapabilities.ts',
    'scripts/run-ai-eval.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe' }
);

const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'react-native') return { NativeModules: {}, Platform: { OS: 'ios' } };
  if (request === 'expo-sqlite') return {};
  if (
    request.endsWith('database/schema') ||
    (request === './schema' && parent?.filename?.includes('database'))
  ) {
    return { getDatabase: () => { throw new Error('Direct schema DB not expected in unit fixture'); }, initDatabase: async () => {} };
  }
  if (request === 'ts-fsrs') return origLoad.call(this, projectReq.resolve('ts-fsrs'), parent, isMain);
  return origLoad.apply(this, arguments);
};

const req = Module.createRequire(import.meta.url);
const { runMigrations } = req(path.join(outDir, 'src', 'database', 'migrations.js'));
const { getDueVocabularyCountWithDb } = req(path.join(outDir, 'src', 'database', 'dueQueries.js'));
const {
  getAnalyticsDashboardWithDb,
  MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION,
} = req(path.join(outDir, 'src', 'database', 'analyticsRepo.js'));
const {
  insertPronunciationAttemptWithDb,
  getPronunciationAttemptsWithDb,
} = req(path.join(outDir, 'src', 'database', 'pronunciationRepo.js'));
const {
  rankPhraseCorrections,
  rankAiChatFeedbacks,
} = req(path.join(outDir, 'src', 'services', 'feedbackRelevance.js'));
const {
  computeBackupChecksum,
  exportBackupPayloadWithDb,
  validateBackupPayload,
  restoreBackupPayloadWithDb,
} = req(path.join(outDir, 'src', 'services', 'backupService.js'));
const {
  appendDiagnostic,
  getDiagnostics,
  clearDiagnostics,
  MAX_DIAGNOSTIC_ENTRIES,
} = req(path.join(outDir, 'src', 'services', 'diagnostics.js'));
const { runAiEvaluation } = req(path.join(outDir, 'scripts', 'run-ai-eval.js'));

function createSqliteAdapter(sqliteDb) {
  return {
    async execAsync(sql) { sqliteDb.exec(sql); },
    async runAsync(sql, params = []) { return sqliteDb.prepare(sql).run(...params); },
    async getAllAsync(sql, params = []) { return sqliteDb.prepare(sql).all(...params); },
    async getFirstAsync(sql, params = []) { return sqliteDb.prepare(sql).get(...params) ?? null; },
    async withTransactionAsync(task) {
      sqliteDb.exec('BEGIN IMMEDIATE;');
      try { await task(); sqliteDb.exec('COMMIT;'); }
      catch (err) { sqliteDb.exec('ROLLBACK;'); throw err; }
    },
  };
}

test('WP-06 Analytics: totals, due parity, 7d/30d local windows, empty DB, missed words & weakest-topic threshold', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);

  const now = new Date(2026, 11, 10, 14, 0, 0).getTime(); // 2026-12-10 14:00 local

  // 1. Empty database safety (no crash, no NaN)
  const emptyDash = await getAnalyticsDashboardWithDb(adapter, 'domain', now);
  assert.equal(emptyDash.totals.total, 0);
  assert.equal(emptyDash.totals.due, 0);
  assert.equal(emptyDash.recommendation.kind, 'all_caught_up');

  // 2. Seed domain + communication vocabulary & quest_history
  sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, topic, normalized_key)
     VALUES
       ('v1', 'Deploy', '部署', '部署', 'bù shǔ', 'Deploy', ?, 'domain', 'term', 'it', 'deploy'),
       ('v2', 'Clinic', '診所', '診所', 'zhěn suǒ', 'Clinic', ?, 'domain', 'term', '', 'clinic'),
       ('v3', 'Hello', '你好', '你好', 'nǐ hǎo', 'Hello', ?, 'communication', 'term', 'daily', 'hello')`
  ).run(now, now, now);
  sqlite.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, lapses, next_review)
     VALUES ('v1', 2, 3, 2, ?), ('v2', 4, 2, 0, ?), ('v3', 4, 2, 0, ?)`
  ).run(now - 1000, now + 86_400_000, now + 86_400_000);

  // Out-of-30d attempt (40 days ago), 10-day-ago attempt, and 3 recent attempts on 'it' (2 wrong, 1 right)
  const dayMs = 86_400_000;
  sqlite.prepare(
    `INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES
       ('q_old', 'v1', 'multiple_choice', 1, ?),
       ('q_10d', 'v2', 'multiple_choice', 1, ?),
       ('q_1', 'v1', 'multiple_choice', 0, ?),
       ('q_2', 'v1', 'multiple_choice', 0, ?),
       ('q_3', 'v1', 'multiple_choice', 1, ?),
       ('q_comm', 'v3', 'multiple_choice', 0, ?)`
  ).run(now - 40 * dayMs, now - 10 * dayMs, now - 2 * dayMs, now - 1 * dayMs, now - 1000, now - 1000);

  const dash = await getAnalyticsDashboardWithDb(adapter, 'domain', now);
  assert.equal(dash.totals.total, 2);
  assert.equal(dash.totals.due, await getDueVocabularyCountWithDb(adapter, 'domain', now));
  assert.equal(dash.totals.due, 1);
  assert.equal(dash.totals.notDue, 1);

  assert.equal(dash.activity7d.attemptCount, 3);
  assert.equal(dash.activity7d.activeDays, 3);
  assert.equal(dash.activity30d.attemptCount, 4); // excludes q_old (40d ago) and q_comm (communication scope)
  assert.equal(dash.activity30d.activeDays, 4);

  // Empty topic normalized to 'other'
  assert.ok(dash.topicProgress.some((t) => t.topic === 'other' && t.vocabCount === 1));
  // Frequently missed ranked by real incorrect attempts & shows fsrsLapses separately
  assert.equal(dash.frequentlyMissed.length, 1);
  assert.equal(dash.frequentlyMissed[0].vocabId, 'v1');
  assert.equal(dash.frequentlyMissed[0].missedCount, 2);
  assert.equal(dash.frequentlyMissed[0].fsrsLapses, 2);

  // Weakest topic selected because 'it' has >= MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION (3)
  assert.equal(MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION, 3);
  assert.equal(dash.recommendation.kind, 'weakest_topic');
  assert.equal(dash.recommendation.topic, 'it');

  // If attempts < 3, falls back to due_items rather than fabricating weakest topic
  sqlite.prepare(`DELETE FROM quest_history WHERE id IN ('q_2', 'q_3')`).run();
  const lowSampleDash = await getAnalyticsDashboardWithDb(adapter, 'domain', now);
  assert.equal(lowSampleDash.recommendation.kind, 'due_items');
  sqlite.close();
});

test('WP-06 Feedback Relevance: keyword + CJK bigram ranking, field priority & empty no-match', () => {
  const phrasePool = [
    { id: 'p1', original_phrase: '銀行卡', native_sample: '金融卡', reason: 'Taiwan bank card', field_key: 'daily', created_at: 100 },
    { id: 'p2', original_phrase: '部署伺服器', native_sample: '上線伺服器', reason: 'IT deploy', field_key: 'it', created_at: 200 },
    { id: 'p3', original_phrase: '部署伺服器', native_sample: '部署主機', reason: 'Medical unrelated', field_key: 'medical', created_at: 300 },
  ];
  const rankedPhrase = rankPhraseCorrections('部署伺服器', phrasePool, 'it', 3);
  assert.equal(rankedPhrase.length, 1); // medical excluded, daily has 0 overlap
  assert.equal(rankedPhrase[0].id, 'p2');
  assert.deepEqual(rankPhraseCorrections('Hôm nay trời mưa', phrasePool, 'it', 3), []);

  const chatPool = [
    { id: 'c1', message_id: 'm1', original_query: 'Đi tàu điện MRT thế nào?', bot_response: '坐地鐵', user_correction: '搭捷運', reason: 'Dùng 捷運', created_at: 100 },
    { id: 'c2', message_id: 'm2', original_query: 'Mua trà sữa ít ngọt', bot_response: '少糖', user_correction: '微糖', reason: 'Khẩu vị Đài Loan', created_at: 200 },
  ];
  const rankedChat = rankAiChatFeedbacks('Hỏi đường đi MRT tàu điện', chatPool, 4);
  assert.equal(rankedChat.length, 1);
  assert.equal(rankedChat[0].id, 'c1');
  assert.deepEqual(rankAiChatFeedbacks('Thuế thu nhập cá nhân', chatPool, 4), []);
});

test('WP-06 Backup & Restore: SHA-256 tamper rejection, secret exclusion, round-trip, 4-tuple dedup, FSRS preservation & rollback', async () => {
  const srcDb = new DatabaseSync(':memory:');
  const srcAdapter = createSqliteAdapter(srcDb);
  await runMigrations(srcAdapter);

  // Seed user data + secret-bearing settings + cache that MUST be excluded
  srcDb.prepare(`INSERT INTO user_topics (id, key, label, is_default, created_at, scope) VALUES ('ut_custom', 'devops', 'DevOps', 0, 1000, 'domain')`).run();
  srcDb.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, topic, normalized_key)
     VALUES ('v_src_1', 'Deploy', '部署', '部署', 'bù shǔ', 'Deploy code', 1000, 'domain', 'term', 'devops', 'deploy')`
  ).run();
  srcDb.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, reps, lapses, state, next_review)
     VALUES ('v_src_1', 5.5, 3.1, 4, 1, 2, 2000000)`
  ).run();
  srcDb.prepare(
    `INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES ('qh_src_1', 'v_src_1', 'multiple_choice', 1, 1500)`
  ).run();
  srcDb.prepare(
    `INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, radar_json, created_at)
     VALUES ('pa_src_1', 'v_src_1', '部署', '部署', 'local', 95, '{"score":95}', 1600)`
  ).run();
  srcDb.prepare(
    `INSERT INTO phrase_corrections (id, original_phrase, native_sample, audio_uri, reason, field_key, created_at)
     VALUES ('pc_1', '銀行卡', '金融卡', 'file:///local/documents/secret_audio.m4a', 'Taiwan', 'daily', 1700)`
  ).run();
  srcDb.prepare(
    `INSERT OR REPLACE INTO app_settings (key, value) VALUES
       ('quest_time', '21:30'),
       ('gemini_keys', 'AIzaSyFakeSecretKey1234567890'),
       ('gemini_quota_ledger', '{"fp":{"dailyCount":3}}'),
       ('local_gpu_url', 'http://192.168.1.99:8000')`
  ).run();
  srcDb.prepare(`INSERT INTO ai_cache (key, value, created_at) VALUES ('cache_1', '{"secret":"AIzaSyCache"}', 1000)`).run();

  const exported = await exportBackupPayloadWithDb(srcAdapter, '1.0.0', 1_700_000_000_000);
  const exportedJson = JSON.stringify(exported);

  // Secret & non-portable data exclusion checks
  assert.equal(exportedJson.includes('AIzaSy'), false);
  assert.equal(exportedJson.includes('gemini_quota_ledger'), false);
  assert.equal(exportedJson.includes('local_gpu_url'), false);
  assert.equal(exportedJson.includes('secret_audio.m4a'), false);
  assert.equal(exportedJson.includes('cache_1'), false);
  assert.equal(exported.data.phrase_corrections[0].audio_uri, null);
  assert.equal(validateBackupPayload(exported).valid, true);

  // Tamper rejection before any DB write
  const tampered = JSON.parse(exportedJson);
  tampered.data.vocabulary[0].vi = 'TAMPERED';
  assert.equal(validateBackupPayload(tampered).valid, false);
  assert.equal(validateBackupPayload({ backup_format_version: 99 }).valid, false);
  assert.equal(validateBackupPayload({ ...exported, data: { ...exported.data, bad_table: [] } }).valid, false);

  // Fresh install round-trip restore
  const dstDb = new DatabaseSync(':memory:');
  const dstAdapter = createSqliteAdapter(dstDb);
  await runMigrations(dstAdapter);
  let genSeq = 1;
  const sum1 = await restoreBackupPayloadWithDb(dstAdapter, exported, () => `restored_${genSeq++}`);
  assert.ok(sum1.inserted >= 6);
  assert.deepEqual(dstDb.prepare('PRAGMA foreign_key_check;').all(), []);

  // Idempotent re-import -> 0 new inserts
  const sum2 = await restoreBackupPayloadWithDb(dstAdapter, exported, () => `restored_${genSeq++}`);
  assert.equal(sum2.inserted, 0);
  assert.ok(sum2.preservedConflict >= 1);

  // Different incoming vocab ID matching existing local 4-tuple preserves local FSRS & remaps pronunciation_attempts
  const diffIdPayload = JSON.parse(exportedJson);
  diffIdPayload.data.vocabulary[0].id = 'foreign_vocab_99';
  diffIdPayload.data.fsrs_state[0].vocab_id = 'foreign_vocab_99';
  diffIdPayload.data.fsrs_state[0].stability = 99.9;
  diffIdPayload.data.pronunciation_attempts[0].id = 'pa_foreign_2';
  diffIdPayload.data.pronunciation_attempts[0].vocab_id = 'foreign_vocab_99';
  const { checksum_sha256: _drop, ...noSum } = diffIdPayload;
  diffIdPayload.checksum_sha256 = computeBackupChecksum(noSum);

  const sum3 = await restoreBackupPayloadWithDb(dstAdapter, diffIdPayload, () => `restored_${genSeq++}`);
  assert.equal(sum3.preservedConflict >= 1, true);
  // Existing local FSRS stability (5.5) was NOT overwritten by 99.9
  assert.equal(dstDb.prepare(`SELECT stability FROM fsrs_state WHERE vocab_id='v_src_1'`).get().stability, 5.5);
  // Foreign pronunciation_attempt was remapped to local 'v_src_1'
  assert.equal(dstDb.prepare(`SELECT vocab_id FROM pronunciation_attempts WHERE id='pa_foreign_2'`).get().vocab_id, 'v_src_1');

  // Injected mid-restore failure rolls back entire transaction
  const failDb = new DatabaseSync(':memory:');
  const failAdapter = createSqliteAdapter(failDb);
  await runMigrations(failAdapter);
  const brokenAdapter = {
    ...failAdapter,
    async runAsync(sql, params = []) {
      if (sql.includes('INSERT INTO quest_history')) {
        throw new Error('Injected mid-restore failure');
      }
      return failAdapter.runAsync(sql, params);
    },
  };
  await assert.rejects(restoreBackupPayloadWithDb(brokenAdapter, exported, () => `fail_${genSeq++}`));
  assert.equal(failDb.prepare('SELECT COUNT(*) AS c FROM vocabulary').get().c, 0);

  srcDb.close();
  dstDb.close();
  failDb.close();
});

test('WP-08 Pronunciation History, Diagnostics Privacy & AI Evaluation Dry-Run', async () => {
  // 1. Pronunciation history persistence & ordering
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, normalized_key)
     VALUES ('v_p1', 'Confirm', '確認', '確認', 'què rèn', 'Confirm', 1000, 'domain', 'term', 'confirm')`
  ).run();

  let seq = 1;
  await insertPronunciationAttemptWithDb(adapter, {
    vocab_id: 'v_p1', target_tw: '確認', transcribed_tw: '確認', stt_source: 'local', score: 92, radar_json: '{"score":92}', created_at: 1000,
  }, () => `pa_${seq++}`);
  await insertPronunciationAttemptWithDb(adapter, {
    vocab_id: 'v_p1', target_tw: '確認', transcribed_tw: '錯', stt_source: 'gemini', score: 45, radar_json: '{"score":45}', created_at: 2000,
  }, () => `pa_${seq++}`);

  const attempts = await getPronunciationAttemptsWithDb(adapter, 'v_p1', 10);
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0].score, 45); // newest first
  assert.equal(attempts[1].score, 92);
  sqlite.close();

  // 2. Diagnostics 50-entry cap, cloning, clearing & secret stripping
  clearDiagnostics();
  for (let i = 0; i < 55; i++) {
    appendDiagnostic({
      timestamp: i,
      logicalCallCount: 1,
      httpAttemptCount: 1,
      retryCount: 0,
      model: 'gemini-3.5-flash-lite',
      status: 200,
      latencyMs: 25,
      cacheHit: false,
      apiKey: 'AIzaSySecretTest',
      bearerToken: 'BearerSecret',
      prompt: 'SecretPrompt',
      url: 'http://192.168.1.50:8000',
    });
  }
  const snap = getDiagnostics();
  assert.equal(snap.length, MAX_DIAGNOSTIC_ENTRIES);
  assert.equal(JSON.stringify(snap).includes('AIzaSySecretTest'), false);
  assert.equal(JSON.stringify(snap).includes('192.168.1.50'), false);
  snap[0].model = 'MUTATED';
  assert.equal(getDiagnostics()[0].model, 'gemini-3.5-flash-lite');
  clearDiagnostics();
  assert.equal(getDiagnostics().length, 0);

  // 3. AI Evaluation runner dry-run (0 network calls) & live-gate check
  const summary = await runAiEvaluation(
    {
      live: false,
      writeReport: false,
      fixturePath: path.join(projectRoot, 'eval', 'taiwan_cases.json'),
      outDir: path.join(outDir, 'reports'),
    },
    {},
    async () => { throw new Error('Network call forbidden in dry-run'); }
  );
  assert.equal(summary.mode, 'dry-run');
  assert.equal(summary.failed, 0);
  assert.ok(summary.attempted >= 9);
  assert.equal(summary.tokenMetadataSource, 'unavailable_dry_run');

  await assert.rejects(
    runAiEvaluation(
      {
        live: true,
        writeReport: false,
        fixturePath: path.join(projectRoot, 'eval', 'taiwan_cases.json'),
        outDir: path.join(outDir, 'reports'),
      },
      {}
    ),
    /GEMINI_API_KEY/
  );
});
