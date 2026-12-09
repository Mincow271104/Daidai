import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

const projectRoot = path.resolve(import.meta.dirname, '..');
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daidai-pkg3-test-'));

const tscCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(
  tscCmd,
  [
    'tsc',
    '--ignoreConfig',
    '--outDir',
    outDir,
    '--module',
    'commonjs',
    '--target',
    'es2022',
    '--esModuleInterop',
    '--skipLibCheck',
    'src/utils/vocabNormalize.ts',
    'src/utils/keyFingerprint.ts',
    'src/utils/similarity.ts',
    'src/utils/aiChatUi.ts',
    'src/constants/offlinePhrases.ts',
    'src/constants/topics.ts',
    'src/constants/fields.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/database/repository.ts',
    'src/services/fsrs.ts',
    'src/services/offlineQuiz.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/modelCapabilities.ts',
    'src/services/diagnostics.ts',
    'src/services/geminiTransport.ts',
    'src/services/secureKeys.ts',
    'src/services/quotaTracker.ts',
    'src/services/api.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe', shell: process.platform === 'win32' }
);

let activeTestDbAdapter = null;

const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'react-native') {
    return { NativeModules: {}, Platform: { OS: 'ios' } };
  }
  if (request === 'react-native-get-random-values') {
    return {};
  }
  if (request === 'uuid') {
    return origLoad.call(this, projectReq.resolve('uuid'), parent, isMain);
  }
  if (request === 'expo-file-system/legacy') {
    return { uploadAsync: async () => ({ status: 500, body: '{}' }), FileSystemUploadType: { MULTIPART: 0 } };
  }
  if (request === 'expo-secure-store') {
    return { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
  }
  if (request === 'expo-notifications') {
    return {
      setNotificationHandler: () => {},
      scheduleNotificationAsync: async () => '',
      cancelScheduledNotificationAsync: async () => {},
    };
  }
  if (
    request.endsWith('database/schema') ||
    (request === './schema' && parent?.filename?.includes('database'))
  ) {
    return {
      getDatabase: () => {
        if (!activeTestDbAdapter) {
          throw new Error('Test DB adapter not initialized');
        }
        return activeTestDbAdapter;
      },
      initDatabase: async () => {},
    };
  }
  if (request === 'ts-fsrs') {
    return origLoad.call(this, projectReq.resolve('ts-fsrs'), parent, isMain);
  }
  return origLoad.apply(this, arguments);
};

const req = Module.createRequire(import.meta.url);
const { runMigrations, LATEST_SCHEMA_VERSION } = req(path.join(outDir, 'database', 'migrations.js'));
const { OFFLINE_PHRASES } = req(path.join(outDir, 'constants', 'offlinePhrases.js'));
const { DEFAULT_TOPICS } = req(path.join(outDir, 'constants', 'topics.js'));
const {
  getDueVocabularyCountWithDb,
  getDueVocabularyRowsWithDb,
  termExistsWithDb,
  insertVocabularyWithDb,
  buildStatusCaseSql,
} = req(path.join(outDir, 'database', 'dueQueries.js'));
const { normalizeVocabularyKey } = req(path.join(outDir, 'utils', 'vocabNormalize.js'));
const { extractValidPhraseRole, getPhraseBadgeInfo } = req(path.join(outDir, 'utils', 'aiChatUi.js'));
const { scheduleFsrsCard, resolveFsrsRating } = req(path.join(outDir, 'services', 'fsrs.js'));
const {
  insertAiChatMessage,
  getAiChatMessages,
} = req(path.join(outDir, 'database', 'repository.js'));
const { flushAndClearQuotaTimerForTest } = req(path.join(outDir, 'services', 'quotaTracker.js'));
const {
  validateDistractorCache,
  shuffleReorderChunks,
  buildOfflineDomainQuests,
  buildOfflineCommunicationQuests,
  buildOfflineReviewSessionQuests,
  CATEGORY_EQUIVALENCE_GROUPS,
} = req(path.join(outDir, 'services', 'offlineQuiz.js'));
const { validateTranslationResponse, validateVocabTerm, validateAiQuest, validateAiChatResponse } =
  req(path.join(outDir, 'services', 'validators.js'));
const {
  normalizeSafeTraditionalCjk,
  detectMainlandLexicalWarnings,
  checkPinyinAlignmentHeuristic,
  segmentChunks,
  validateTaiwanOutput,
} = req(path.join(outDir, 'services', 'guardrails.js'));
const { getAvailableModelsForKey, invalidateModelCapabilitiesCache } = req(
  path.join(outDir, 'services', 'modelCapabilities.js')
);
const { appendDiagnostic, getDiagnostics, clearDiagnostics, MAX_DIAGNOSTIC_ENTRIES } = req(
  path.join(outDir, 'services', 'diagnostics.js')
);
const {
  ensureGeminiKeysInitialized,
  translateInstantFirstPass,
  sendAiChatMessage,
  suggestTerms,
  generateQuests,
  cleanChineseSentence,
  setCustomUserKeys,
  setGeminiFetchOverrideForTest,
} = req(path.join(outDir, 'services', 'api.js'));

function createSqliteAdapter(sqliteDb) {
  return {
    async execAsync(sql) {
      sqliteDb.exec(sql);
    },
    async runAsync(sql, params = []) {
      const stmt = sqliteDb.prepare(sql);
      return stmt.run(...params);
    },
    async getAllAsync(sql, params = []) {
      const stmt = sqliteDb.prepare(sql);
      return stmt.all(...params);
    },
    async getFirstAsync(sql, params = []) {
      const stmt = sqliteDb.prepare(sql);
      return stmt.get(...params) ?? null;
    },
    async withTransactionAsync(task) {
      sqliteDb.exec('BEGIN IMMEDIATE;');
      try {
        await task();
        sqliteDb.exec('COMMIT;');
      } catch (err) {
        sqliteDb.exec('ROLLBACK;');
        throw err;
      }
    },
  };
}

test('A2: 14-table legacy v0 -> v1 -> v2 migration preserves all rows, duplicates, FKs, and seeds', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);

  // Partially migrated v0 database containing rows in ALL 14 legacy tables
  sqlite.exec(`
    CREATE TABLE vocabulary (
      id TEXT PRIMARY KEY NOT NULL, original_term TEXT NOT NULL, tw_term TEXT NOT NULL, tw_traditional TEXT NOT NULL,
      cn_simplified TEXT, pinyin TEXT NOT NULL, category TEXT DEFAULT 'it', context_sentence TEXT NOT NULL,
      context_note TEXT, captured_at INTEGER NOT NULL, source TEXT DEFAULT 'voice', is_favorite INTEGER DEFAULT 0, vi TEXT
    );
    CREATE TABLE fsrs_state (
      vocab_id TEXT PRIMARY KEY NOT NULL, stability REAL DEFAULT 0, difficulty REAL DEFAULT 5, elapsed_days REAL DEFAULT 0,
      scheduled_days REAL DEFAULT 0, reps INTEGER DEFAULT 0, lapses INTEGER DEFAULT 0, state INTEGER DEFAULT 0,
      last_review INTEGER, next_review INTEGER NOT NULL, FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
    );
    CREATE TABLE quest_history (
      id TEXT PRIMARY KEY NOT NULL, vocab_id TEXT NOT NULL, quest_type TEXT NOT NULL, answer_given INTEGER,
      correct_index INTEGER, is_correct INTEGER NOT NULL, time_taken_ms INTEGER, completed_at INTEGER NOT NULL,
      FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
    );
    CREATE TABLE conversation_messages (
      id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL, sender TEXT NOT NULL, spoken_text TEXT NOT NULL,
      translation_tw TEXT NOT NULL, translation_vi TEXT NOT NULL, translation_en TEXT NOT NULL, pinyin TEXT NOT NULL,
      natural_tw TEXT, natural_pinyin TEXT, natural_note TEXT, chunks TEXT, created_at INTEGER NOT NULL, is_saved INTEGER DEFAULT 0
    );
    CREATE TABLE conversation_sessions (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, turn_count INTEGER DEFAULT 0
    );
    CREATE TABLE app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE ai_cache (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE phrase_corrections (
      id TEXT PRIMARY KEY NOT NULL, original_phrase TEXT NOT NULL, native_sample TEXT NOT NULL,
      audio_uri TEXT, reason TEXT, field_key TEXT, created_at INTEGER NOT NULL
    );
    CREATE TABLE custom_scenarios (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, prompt TEXT NOT NULL, topic TEXT, turns_json TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE offline_phrases (
      id TEXT PRIMARY KEY NOT NULL, vi TEXT NOT NULL, tw TEXT NOT NULL, pinyin TEXT NOT NULL,
      en TEXT, category TEXT NOT NULL, keywords TEXT, normalized_vi TEXT NOT NULL
    );
    CREATE TABLE user_topics (
      id TEXT PRIMARY KEY NOT NULL, key TEXT UNIQUE NOT NULL, label TEXT NOT NULL, icon TEXT, is_default INTEGER DEFAULT 0, created_at INTEGER NOT NULL
    );
    CREATE TABLE ai_chat_sessions (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE ai_chat_messages (
      id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL,
      pinyin TEXT, vi TEXT, explanation TEXT, created_at INTEGER NOT NULL, feedback INTEGER DEFAULT 0, feedback_note TEXT,
      FOREIGN KEY (session_id) REFERENCES ai_chat_sessions(id) ON DELETE CASCADE
    );
    CREATE TABLE ai_chat_feedback (
      id TEXT PRIMARY KEY NOT NULL, message_id TEXT NOT NULL, original_query TEXT NOT NULL,
      bot_response TEXT NOT NULL, user_correction TEXT NOT NULL, reason TEXT, created_at INTEGER NOT NULL
    );

    INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, vi)
    VALUES ('dup1', 'Deploy!', '部署', '部署', 'bù shǔ', 'Deploy code', 1000, 'Triển khai'),
           ('dup2', 'deploy', '部署', '部署', 'bù shǔ', 'Deploy app', 2000, 'Triển khai');
    INSERT INTO fsrs_state (vocab_id, stability, difficulty, next_review) VALUES ('dup1', 0, 5, 1000), ('dup2', 2.5, 4.2, 9999999999999);
    INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES ('qh1', 'dup2', 'multiple_choice', 1, 2000);
    INSERT INTO conversation_sessions (id, title, created_at, updated_at, turn_count) VALUES ('cs1', 'Conv 1', 1000, 2000, 1);
    INSERT INTO conversation_messages (id, session_id, sender, spoken_text, translation_tw, translation_vi, translation_en, pinyin, created_at)
    VALUES ('cm1', 'cs1', 'me', 'Hi', '你好', 'Xin chào', 'Hi', 'nǐ hǎo', 1000);
    INSERT INTO app_settings (key, value) VALUES ('quest_time', '21:15');
    INSERT INTO ai_cache (key, value, created_at) VALUES ('k1', '{"ok":true}', 1000);
    INSERT INTO phrase_corrections (id, original_phrase, native_sample, created_at) VALUES ('pc1', '銀行卡', '金融卡', 1000);
    INSERT INTO custom_scenarios (id, title, prompt, turns_json, created_at) VALUES ('sc1', 'Cafe', 'Order', '[]', 1000);
    INSERT INTO offline_phrases (id, vi, tw, pinyin, category, normalized_vi) VALUES ('s_11', 'old', '我想辦銀行卡。', 'old', 'shopping', 'old');
    INSERT INTO user_topics (id, key, label, is_default, created_at) VALUES ('ut1', 'legacy_custom_topic', 'Legacy Custom', 0, 1000);
    INSERT INTO ai_chat_sessions (id, title, created_at, updated_at) VALUES ('s1', 'Chat', 1000, 1000);
    INSERT INTO ai_chat_messages (id, session_id, role, content, created_at) VALUES ('m1', 's1', 'assistant', 'Hi', 1000);
    INSERT INTO ai_chat_feedback (id, message_id, original_query, bot_response, user_correction, created_at)
    VALUES ('fb1', 'm1', 'q', 'b', 'c', 1000);
  `);

  // Record baseline counts & primary keys BEFORE migration for all 14 legacy tables
  const all14Tables = [
    ['vocabulary', 'id'],
    ['fsrs_state', 'vocab_id'],
    ['quest_history', 'id'],
    ['conversation_messages', 'id'],
    ['conversation_sessions', 'id'],
    ['app_settings', 'key'],
    ['ai_cache', 'key'],
    ['phrase_corrections', 'id'],
    ['custom_scenarios', 'id'],
    ['offline_phrases', 'id'],
    ['user_topics', 'id'],
    ['ai_chat_sessions', 'id'],
    ['ai_chat_messages', 'id'],
    ['ai_chat_feedback', 'id'],
  ];
  const preMigration = {};
  for (const [tbl, pkCol] of all14Tables) {
    const pks = sqlite.prepare(`SELECT ${pkCol} AS pk FROM ${tbl}`).all().map((r) => r.pk).sort();
    preMigration[tbl] = { count: pks.length, pks };
  }

  assert.equal(await runMigrations(adapter), LATEST_SCHEMA_VERSION);
  assert.equal(LATEST_SCHEMA_VERSION, 3);
  assert.equal(sqlite.prepare('PRAGMA user_version;').get().user_version, 3);
  // Idempotency
  assert.equal(await runMigrations(adapter), 3);

  // Verify exact row counts & exact sorted primary-key arrays across ALL 14 tables
  // (including exact expected seed keys for app_settings, offline_phrases, and user_topics)
  const expectedSeededPks = {
    app_settings: Array.from(new Set([
      ...preMigration.app_settings.pks,
      'quest_time',
      'streak',
      'last_streak_date',
      'onboarding_done',
      'auto_speak_enabled',
      'gemini_keys',
      'model_tier',
    ])).sort(),
    offline_phrases: Array.from(new Set([
      ...preMigration.offline_phrases.pks,
      ...OFFLINE_PHRASES.map((p) => p.id),
    ])).sort(),
    user_topics: Array.from(new Set([
      ...preMigration.user_topics.pks,
      ...DEFAULT_TOPICS.map((t) => `default_${t.key}`),
    ])).sort(),
  };

  for (const [tbl, pkCol] of all14Tables) {
    const actualPks = sqlite.prepare(`SELECT ${pkCol} AS pk FROM ${tbl}`).all().map((r) => r.pk).sort();
    const expectedPks = expectedSeededPks[tbl] ?? preMigration[tbl].pks;
    assert.equal(actualPks.length, expectedPks.length, `Exact row count mismatch in ${tbl}`);
    assert.deepEqual(actualPks, expectedPks, `Exact PK set mismatch in ${tbl}`);
  }

  // Verify foreign-key relationships & important persisted values
  assert.deepEqual(
    sqlite.prepare('SELECT vocab_id FROM fsrs_state ORDER BY vocab_id').all().map((r) => r.vocab_id),
    ['dup1', 'dup2']
  );
  assert.equal(sqlite.prepare("SELECT vocab_id FROM quest_history WHERE id='qh1'").get().vocab_id, 'dup2');
  assert.equal(sqlite.prepare("SELECT session_id FROM conversation_messages WHERE id='cm1'").get().session_id, 'cs1');
  assert.equal(sqlite.prepare("SELECT session_id FROM ai_chat_messages WHERE id='m1'").get().session_id, 's1');
  assert.equal(sqlite.prepare("SELECT message_id FROM ai_chat_feedback WHERE id='fb1'").get().message_id, 'm1');
  assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check;').all(), []);

  assert.equal(sqlite.prepare("SELECT value FROM app_settings WHERE key='quest_time'").get().value, '21:15');
  assert.equal(sqlite.prepare("SELECT difficulty FROM fsrs_state WHERE vocab_id='dup1'").get().difficulty, 0);
  assert.equal(sqlite.prepare("SELECT difficulty FROM fsrs_state WHERE vocab_id='dup2'").get().difficulty, 4.2);
  assert.equal(sqlite.prepare("SELECT normalized_key FROM vocabulary WHERE id='dup1'").get().normalized_key, 'deploy');
  assert.equal(sqlite.prepare("SELECT phrase_role FROM ai_chat_messages WHERE id='m1'").get().phrase_role, null);

  // Check indexes & pronunciation_attempts cascade
  const indexes = sqlite.prepare("SELECT name, sql FROM sqlite_master WHERE type='index'").all();
  assert.ok(indexes.some((i) => i.name === 'idx_vocab_identity' && !/UNIQUE/i.test(i.sql)));
  assert.ok(indexes.some((i) => i.name === 'idx_vocab_identity_tw' && !/UNIQUE/i.test(i.sql)));
  sqlite.prepare("INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, created_at) VALUES ('pa1','dup1','部署','部署','local',0.9,3000)").run();
  sqlite.prepare("DELETE FROM vocabulary WHERE id='dup1'").run();
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS c FROM pronunciation_attempts').get().c, 0);

  assert.equal(sqlite.prepare("SELECT tw FROM offline_phrases WHERE id='s_11'").get().tw, '我想辦金融卡。');
  assert.equal(sqlite.prepare("SELECT tw FROM offline_phrases WHERE id='s_11b'").get().tw, '我想辦提款卡。');
  sqlite.close();

  // Existing v2 database -> v3 upgrades cleanly and failed v2 -> v3 rolls back to version 2
  const v2Db = new DatabaseSync(':memory:');
  const v2Adapter = createSqliteAdapter(v2Db);
  await runMigrations(v2Adapter);
  v2Db.exec('DROP INDEX IF EXISTS idx_vocab_identity_tw; PRAGMA user_version = 2;');
  assert.equal(await runMigrations(v2Adapter), 3);
  const v2Indexes = v2Db.prepare("SELECT name, sql FROM sqlite_master WHERE type='index'").all();
  assert.ok(v2Indexes.some((i) => i.name === 'idx_vocab_identity_tw' && !/UNIQUE/i.test(i.sql)));
  v2Db.close();

  const failV2Db = new DatabaseSync(':memory:');
  const failV2Adapter = createSqliteAdapter(failV2Db);
  await runMigrations(failV2Adapter);
  failV2Db.exec('DROP INDEX IF EXISTS idx_vocab_identity_tw; PRAGMA user_version = 2;');
  const brokenAdapter = {
    ...failV2Adapter,
    async runAsync(sql, params = []) {
      if (sql.includes('idx_vocab_identity_tw')) {
        throw new Error('Simulated v2->v3 failure');
      }
      return failV2Adapter.runAsync(sql, params);
    },
  };
  await assert.rejects(runMigrations(brokenAdapter));
  assert.equal(failV2Db.prepare('PRAGMA user_version;').get().user_version, 2);
  failV2Db.close();
});

test('A1: Strict 4-tuple vocabulary identity, transactional deduplication & no duplicate FSRS states', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);

  let seq = 1;
  const baseItem = {
    original_term: '  Deploy!! ',
    tw_term: '部署',
    tw_traditional: '部署',
    pinyin: 'bù shǔ',
    category: 'it',
    context_sentence: 'Deploy code',
    scope: 'domain',
    kind: 'term',
  };

  const first = await insertVocabularyWithDb(adapter, baseItem, () => `v_${seq++}`);
  assert.equal(first.inserted, true);

  // Exact same 4-tuple identity (with case/whitespace/punctuation diff) -> returns existing, no 2nd row/FSRS
  const dup = await insertVocabularyWithDb(
    adapter,
    { ...baseItem, original_term: 'deploy' },
    () => `v_${seq++}`
  );
  assert.equal(dup.inserted, false);
  assert.equal(dup.row.id, first.row.id);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS c FROM vocabulary').get().c, 1);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS c FROM fsrs_state').get().c, 1);

  // Same original_term, different Traditional Chinese -> distinct
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'term', '發佈', 'domain'), false);
  const diffTw = await insertVocabularyWithDb(
    adapter,
    { ...baseItem, tw_term: '發佈', tw_traditional: '發佈' },
    () => `v_${seq++}`
  );
  assert.equal(diffTw.inserted, true);

  // Same Traditional Chinese, different normalized original term -> distinct
  assert.equal(await termExistsWithDb(adapter, 'release', 'term', '部署', 'domain'), false);

  // Same term in different scope -> distinct
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'term', '部署', 'communication'), false);

  // Same identity in different kind -> distinct
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'sentence', '部署', 'domain'), false);

  // Same tw_term but different tw_traditional -> distinct (no tw_term identity fallback)
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'term', '發佈新版', 'domain'), false);
  const diffTwSameTwTerm = await insertVocabularyWithDb(
    adapter,
    { ...baseItem, tw_term: '部署', tw_traditional: '發佈新版' },
    () => `v_${seq++}`
  );
  assert.equal(diffTwSameTwTerm.inserted, true);

  // Missing tw_traditional does not produce a false-positive match
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'term', '', 'domain'), false);
  assert.equal(await termExistsWithDb(adapter, 'deploy', 'term', undefined, 'domain'), false);
  sqlite.close();
});

test('B3 & D: Honest review vs not_due status semantics & shared FSRS due predicate parity', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);

  const now = 1_700_000_000_000;
  // Never-reviewed item with future next_review -> must be 'not_due', NEVER 'mastered'
  sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, normalized_key)
     VALUES ('never_rev', 'FutureNew', '新詞', '新詞', 'xīn cí', 'ctx', ?, 'domain', 'term', 'futurenew')`
  ).run(now);
  sqlite.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, next_review) VALUES ('never_rev', 0, 0, ?)`
  ).run(now + 86_400_000);

  // Correctly reviewed item with future next_review -> 'not_due'
  sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, normalized_key)
     VALUES ('ok_future', 'FutureOK', '未來', '未來', 'wèi lái', 'ctx', ?, 'domain', 'term', 'futureok')`
  ).run(now);
  sqlite.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, next_review) VALUES ('ok_future', 3, 2, ?)`
  ).run(now + 86_400_000);
  sqlite.prepare(
    `INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES ('q1', 'ok_future', 'multiple_choice', 1, ?)`
  ).run(now);

  // Wrong latest answer overrides future next_review -> 'review' (due!)
  sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, normalized_key)
     VALUES ('wrong_due', 'FutureWrong', '錯誤', '錯誤', 'cuò wù', 'ctx', ?, 'domain', 'term', 'futurewrong')`
  ).run(now);
  sqlite.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, next_review) VALUES ('wrong_due', 3, 2, ?)`
  ).run(now + 86_400_000);
  sqlite.prepare(
    `INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES ('q2', 'wrong_due', 'multiple_choice', 0, ?)`
  ).run(now);

  const statusRows = sqlite
    .prepare(`SELECT v.id, ${buildStatusCaseSql()} FROM vocabulary v LEFT JOIN fsrs_state f ON v.id = f.vocab_id`)
    .all(now);
  const byId = Object.fromEntries(statusRows.map((r) => [r.id, r.status]));
  assert.equal(byId.never_rev, 'not_due');
  assert.equal(byId.ok_future, 'not_due');
  assert.equal(byId.wrong_due, 'review');

  assert.equal(await getDueVocabularyCountWithDb(adapter, 'domain', now), 1);
  const dueRows = await getDueVocabularyRowsWithDb(adapter, 5, 'domain', now);
  assert.equal(dueRows.length, 1);
  assert.equal(dueRows[0].id, 'wrong_due');
  sqlite.close();
});

test('B1 & B2: Strict category-safe offline distractors & zero Gemini calls in review session', async () => {
  const origFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    throw new Error('Network unavailable in offline test');
  };

  try {
    const itPool = {
      id: 'it1', original_term: 'API', tw_term: '應用程式介面', tw_traditional: '應用程式介面',
      pinyin: 'yìng yòng chéng shì jiè miàn', vi: 'Giao diện lập trình', category: 'it',
      context_sentence: 'API', captured_at: 1000, scope: 'domain',
    };
    const medTarget = {
      id: 'med1', original_term: 'Clinic', tw_term: '診所', tw_traditional: '診所',
      pinyin: 'zhěn suǒ', vi: 'Phòng khám', category: 'medical',
      distractors_json: JSON.stringify({
        version: 1,
        items: [
          { tw: '診所', vi: 'Phòng khám', category: 'medical' }, // answer itself -> reject
          { tw: '伺服器', vi: 'Máy chủ', category: 'it' }, // cross-category -> reject
          { tw: '掛號', vi: 'Đăng ký khám', category: 'medical' },
        ],
      }),
      context_sentence: '診所', captured_at: 1000, scope: 'domain',
    };
    const mfgTarget = {
      id: 'mfg1', original_term: 'Mold', tw_term: '模具', tw_traditional: '模具',
      pinyin: 'mó jù', vi: 'Khuôn mẫu', category: 'manufacturing',
      context_sentence: '模具', captured_at: 1000, scope: 'domain',
    };
    const customTarget = {
      id: 'cust1', original_term: 'Turbine', tw_term: '渦輪', tw_traditional: '渦輪',
      pinyin: 'wō lún', vi: 'Tua-bin', category: 'aerospace_custom',
      context_sentence: '渦輪', captured_at: 1000, scope: 'domain',
    };

    // Conservative category policy: 'other' is NOT in CATEGORY_EQUIVALENCE_GROUPS
    assert.equal(CATEGORY_EQUIVALENCE_GROUPS.other, undefined);
    // Cache with missing category when expectedCategory is known must be rejected
    const missingCatCache = JSON.stringify({
      version: 1,
      items: [
        { tw: '掛號', vi: 'Đăng ký khám' }, // missing category -> reject
        { tw: '門診', vi: 'Khám ngoại trú', category: 'medical' },
      ],
    });
    const validatedCache = validateDistractorCache(missingCatCache, '診所', 'medical');
    assert.equal(validatedCache.length, 1);
    assert.equal(validatedCache[0].tw, '門診');

    const quests = await buildOfflineReviewSessionQuests(
      'domain',
      [medTarget, mfgTarget, customTarget],
      [medTarget, mfgTarget, customTarget, itPool],
      'medical'
    );
    assert.equal(fetchCalls, 0); // Zero Gemini HTTP calls!
    assert.ok(!quests[0].options.includes('Giao diện lập trình'));
    assert.ok(!quests[0].options.includes('Máy chủ'));
    assert.ok(!quests[1].options.includes('Giao diện lập trình'));
    assert.equal(quests[2].kind, 'self_check'); // Unmapped custom category with <2 distractors -> self_check

    const commQuests = await buildOfflineReviewSessionQuests(
      'communication',
      [{
        id: 'c1', original_term: 'Hello', tw_term: '你好', tw_traditional: '你好',
        pinyin: 'nǐ hǎo', vi: 'Xin chào', category: 'daily',
        context_sentence: '你好', captured_at: 1000, scope: 'communication',
      }],
      [medTarget, itPool],
      'daily'
    );
    assert.equal(fetchCalls, 0);
    assert.equal(commQuests.length, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('C: Real repository insertAiChatMessage / getAiChatMessages phrase_role & legacy NULL preservation', async () => {
  assert.equal(extractValidPhraseRole({ phrase_role: 'quote' }, undefined), 'quote');
  assert.equal(extractValidPhraseRole({}, JSON.stringify({ phrase_role: 'analysis' })), 'analysis');
  assert.equal(extractValidPhraseRole({ phrase_role: 'invalid_role' }, { phrase_role: 'also_bad' }), null);
  assert.equal(extractValidPhraseRole({}, undefined), null);

  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  activeTestDbAdapter = adapter;
  try {
    sqlite.prepare("INSERT INTO ai_chat_sessions (id, title, created_at, updated_at) VALUES ('s1', 'Chat', 1000, 1000)").run();

    const role1 = extractValidPhraseRole({}, JSON.stringify({ phrase_role: 'recommended' }));
    await insertAiChatMessage({
      session_id: 's1',
      role: 'assistant',
      content: 'Try this',
      tw: '請問可以嗎？',
      phrase_role: role1 ?? undefined,
      metadata: JSON.stringify({ phrase_role: 'recommended' }),
    });

    const roleNull = extractValidPhraseRole({}, JSON.stringify({ thought_summary: 'legacy' }));
    await insertAiChatMessage({
      session_id: 's1',
      role: 'assistant',
      content: 'đồng nghiệp nói câu này',
      tw: '再看看好了',
      phrase_role: roleNull ?? undefined,
      metadata: JSON.stringify({ thought_summary: 'legacy' }),
    });

    const messages = await getAiChatMessages('s1');
    assert.equal(messages.length, 2);
    const loadedRec = messages[0];
    const loadedLeg = messages[1];
    assert.equal(loadedRec.phrase_role, 'recommended');
    assert.equal(loadedLeg.phrase_role, undefined);
    assert.equal(getPhraseBadgeInfo(loadedRec).role, 'recommended');
    assert.equal(getPhraseBadgeInfo(loadedLeg).role, 'quote');
  } finally {
    activeTestDbAdapter = null;
    sqlite.close();
  }
});

test('D1–D4: API boundary validation (suggestTerms, Flash/Reasoning Chat), code-switch preservation & diagnostics', async () => {
  // C3: Direct cleanChineseSentence preserves LINE Pay, Slack, API
  assert.equal(cleanChineseSentence('请用 LINE Pay 确认'), '請用 LINE Pay 確認');
  assert.equal(cleanChineseSentence('Slack 上有会议通知'), 'Slack 上有會議通知');
  assert.equal(cleanChineseSentence('请透过 API 提交资料'), '請透過 API 提交資料');

  // D3: Empty intersection on HTTP 200 /models returns compatible: false (no unsafe fallback)
  invalidateModelCapabilitiesCache();
  const emptyCap = await getAvailableModelsForKey('KEY_NO_MATCH', ['gemini-3.5-flash-lite'], {
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ models: [{ name: 'models/other-model', supportedGenerationMethods: ['generateContent'] }] }),
    }),
  });
  assert.equal(emptyCap.compatible, false);
  assert.deepEqual(emptyCap.models, []);

  // Network error triggers safe fallback without disabling configured models
  const netErrCap = await getAvailableModelsForKey('KEY_NET_ERR', ['gemini-3.5-flash-lite'], {
    fetchImpl: async () => { throw new Error('Network down'); },
  });
  assert.equal(netErrCap.compatible, true);
  assert.equal(netErrCap.fromNetworkFallback, true);
  assert.deepEqual(netErrCap.models, ['gemini-3.5-flash-lite']);

  // Real in-memory SQLite DB for QuotaTracker during API boundary tests (no DB mock warnings)
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);
  activeTestDbAdapter = adapter;

  await ensureGeminiKeysInitialized();
  setCustomUserKeys(['FAKE_BOUNDARY_KEY']);
  invalidateModelCapabilitiesCache();

  const okModelsRes = () => new Response(
    JSON.stringify({ models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] }),
    { status: 200 }
  );

  try {
    // 1. translateInstantFirstPass valid & malformed
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  translation_tw: '请用 LINE Pay 确认',
                  pinyin: 'qǐng yòng LINE Pay quèrèn',
                  translation_vi: 'Vui lòng xác nhận bằng LINE Pay',
                  translation_en: 'Please confirm with LINE Pay',
                  chunks: ['请用', 'LINE Pay', '确认'],
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const okRes = await translateInstantFirstPass('Vui lòng xác nhận', 'me', 'it');
    assert.equal(okRes.translation_tw, '請用 LINE Pay 確認');
    assert.equal(okRes.pinyin, 'qǐng yòng LINE Pay quèrèn');

    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ pinyin: 123 }) }] } }] }),
        { status: 200 }
      );
    });
    await assert.rejects(translateInstantFirstPass('Test bad output', 'me', 'it'));

    // 2. suggestTerms validator (partially invalid filters + diagnostic, all invalid throws)
    clearDiagnostics();
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  terms: [
                    { original_term: 'API', tw_traditional: 'API 接口', pinyin: 'API jiē kǒu', vi: 'Giao diện API' },
                    { original_term: '', tw_traditional: '無效', pinyin: 'wú xiào' },
                  ],
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const suggested = await suggestTerms('it', []);
    assert.equal(suggested.length, 1);
    assert.equal(suggested[0].tw_traditional, 'API 接口');
    assert.ok(getDiagnostics().some((d) => d.errorCategory === 'vocab_term_validation' && d.guardrailWarnings?.includes('dropped_invalid_terms:1')));

    // 3. sendAiChatMessage Flash mode (valid code-switch, zero-bloat, invalid rejected)
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  content: 'Dùng LINE Pay thanh toán nhé',
                  tw: '请用 LINE Pay 确认',
                  pinyin: 'qǐng yòng LINE Pay quèrèn',
                  vi: 'Vui lòng xác nhận bằng LINE Pay',
                  phrase_role: 'recommended',
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const flashReply = await sendAiChatMessage('Thanh toán LINE Pay', [], [], 'flash');
    assert.equal(flashReply.tw, '請用 LINE Pay 確認');
    assert.equal(flashReply.phrase_role, 'recommended');

    // Zero-bloat explanation-only Flash response
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  content: 'Ở Đài Loan tiền mừng thường dùng số chẵn.',
                  tw: '',
                  pinyin: '',
                  vi: '',
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const zeroBloat = await sendAiChatMessage('Tiền mừng Đài Loan', [], [], 'flash');
    assert.equal(zeroBloat.tw, '');

    // Invalid Flash response rejected
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ content: '' }) }] } }] }),
        { status: 200 }
      );
    });
    await assert.rejects(sendAiChatMessage('Invalid flash', [], [], 'flash'));

    // 4. sendAiChatMessage Reasoning mode (valid 2-pass with Slack code-switch)
    let pass = 0;
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      pass += 1;
      if (pass === 1) {
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ draft: 'Slack 上有會議通知' }) }] } }] }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  content: 'Có thông báo họp trên Slack',
                  primary_phrase: {
                    tw: 'Slack 上有会议通知',
                    pinyin: 'Slack shàng yǒu huìyì tōngzhī',
                    vi: 'Trên Slack có thông báo họp',
                    role: 'quote',
                  },
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const reasoningReply = await sendAiChatMessage('Thông báo họp Slack', [], [], 'reasoning');
    assert.equal(reasoningReply.tw, 'Slack 上有會議通知');
    assert.equal(reasoningReply.phrase_role, 'quote');

    // 5. generateQuests() normalizes Simplified->Traditional distractors, preserves code-switching,
    //    deduplicates normalized distractors, removes normalized answer-equal distractors, and falls back safely.
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  items: [
                    {
                      i: 0,
                      wrong: [
                        '请用 LINE Pay 确认', // equals normalized answer -> must be removed!
                        'Slack 上有会议通知', // S2T -> Slack 上有會議通知 (code-switch intact)
                        'Slack 上有會議通知', // duplicate after normalization -> deduplicated!
                        'server 部署 API', // preserves English code-switching
                        '请透过 API 提交资料', // S2T -> 請透過 API 提交資料
                      ],
                    },
                  ],
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const [qNorm] = await generateQuests(
      [{ original_term: 'Confirm', tw_traditional: '請用 LINE Pay 確認', pinyin: 'qǐng yòng LINE Pay quèrèn' }],
      'it'
    );
    assert.equal(qNorm.options.length, 4);
    assert.equal(qNorm.options[qNorm.correct_index], '請用 LINE Pay 確認');
    assert.equal(qNorm.options.filter((o) => o === '請用 LINE Pay 確認').length, 1);
    assert.ok(qNorm.options.includes('Slack 上有會議通知'));
    assert.ok(qNorm.options.includes('server 部署 API'));
    assert.ok(qNorm.options.includes('請透過 API 提交資料'));
    assert.equal(new Set(qNorm.options).size, 4);

    // Malformed items / wrong arrays safely fall back to local distractors
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({ items: [{ i: 0, wrong: [123, null, ''] }] }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const [qFallback] = await generateQuests(
      [{ original_term: 'Deploy', tw_traditional: '部署', pinyin: 'bù shǔ' }],
      'it'
    );
    assert.equal(qFallback.options.length, 4);
    assert.equal(qFallback.options[qFallback.correct_index], '部署');
    assert.ok(qFallback.options.every((o) => typeof o === 'string' && o.trim().length > 0));

    // A. Root items is malformed (items: null) -> safe local fallback, no crash
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items: null }) }] } }] }),
        { status: 200 }
      );
    });
    const [qNullRoot] = await generateQuests(
      [{ original_term: 'Cache', tw_traditional: '快取', pinyin: 'kuài qǔ' }],
      'it'
    );
    assert.equal(qNullRoot.options.length, 4);
    assert.equal(qNullRoot.options[qNullRoot.correct_index], '快取');
    assert.ok(qNullRoot.options.every((o) => typeof o === 'string' && o.trim().length > 0));

    // B. Item wrong is malformed (wrong: null) and out-of-range index -> ignored safely, local fallback works
    setGeminiFetchOverrideForTest(async (url) => {
      if (String(url).includes('/models?')) return okModelsRes();
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [{
                text: JSON.stringify({
                  items: [
                    { i: 0, wrong: null },
                    { i: 99, wrong: ['不該使用'] },
                    { i: -1, wrong: ['也不該使用'] },
                  ],
                }),
              }],
            },
          }],
        }),
        { status: 200 }
      );
    });
    const [qNullWrong] = await generateQuests(
      [{ original_term: 'Latency', tw_traditional: '延遲', pinyin: 'yán chí' }],
      'it'
    );
    assert.equal(qNullWrong.options.length, 4);
    assert.equal(qNullWrong.options[qNullWrong.correct_index], '延遲');
    assert.ok(!qNullWrong.options.includes('不該使用'));
    assert.ok(!qNullWrong.options.includes('也不該使用'));
    assert.ok(qNullWrong.options.every((o) => typeof o === 'string' && o.trim().length > 0));
  } finally {
    await flushAndClearQuotaTimerForTest();
    setGeminiFetchOverrideForTest(undefined);
    setCustomUserKeys([]);
    invalidateModelCapabilitiesCache();
    activeTestDbAdapter = null;
    sqlite.close();
  }

  // D4: Diagnostics strips extra sensitive properties and caps at 50 entries
  clearDiagnostics();
  for (let i = 0; i < 55; i++) {
    appendDiagnostic({
      timestamp: i,
      logicalCallCount: 1,
      httpAttemptCount: 1,
      retryCount: 0,
      model: 'gemini-3.5-flash-lite',
      status: 200,
      latencyMs: 50,
      cacheHit: false,
      apiKey: 'SECRET_KEY',
      bearerToken: 'SECRET_BEARER',
      authorization: 'Bearer SECRET',
      prompt: 'RAW_PROMPT',
      userMessage: 'PRIVATE_MSG',
      rawResponse: 'RAW_RESP',
    });
  }
  const diags = getDiagnostics();
  assert.equal(diags.length, MAX_DIAGNOSTIC_ENTRIES);
  for (const key of ['apiKey', 'bearerToken', 'authorization', 'prompt', 'userMessage', 'rawResponse']) {
    assert.equal(diags[0][key], undefined);
  }
});

test('FSRS & 2-chunk reorder invariants', () => {
  const baseState = {
    vocab_id: 'v1', stability: 0, difficulty: 0, elapsed_days: 0,
    scheduled_days: 0, reps: 0, lapses: 0, state: 0, next_review: Date.now(),
  };
  assert.equal(resolveFsrsRating(false, 'easy'), 1);
  assert.equal(resolveFsrsRating(true, 'hard'), 2);
  assert.equal(resolveFsrsRating(true, 'good'), 3);
  assert.equal(resolveFsrsRating(true, 'easy'), 4);
  const res = scheduleFsrsCard(baseState, false, 'easy', new Date('2026-12-10T00:00:00Z'));
  assert.equal(res.ratingUsed, 1);

  assert.deepEqual(shuffleReorderChunks(['今天', '很忙']).shuffled, ['很忙', '今天']);
  assert.equal(shuffleReorderChunks(['好', '好']).valid, false);
});

fs.rmSync(outDir, { recursive: true, force: true });
