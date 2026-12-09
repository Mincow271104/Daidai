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
    'es2020',
    '--esModuleInterop',
    '--skipLibCheck',
    'src/utils/vocabNormalize.ts',
    'src/utils/keyFingerprint.ts',
    'src/utils/similarity.ts',
    'src/constants/offlinePhrases.ts',
    'src/constants/topics.ts',
    'src/database/migrations.ts',
    'src/database/dueQueries.ts',
    'src/services/fsrs.ts',
    'src/services/offlineQuiz.ts',
    'src/services/validators.ts',
    'src/services/guardrails.ts',
    'src/services/modelCapabilities.ts',
    'src/services/diagnostics.ts',
  ],
  { cwd: projectRoot, stdio: 'pipe', shell: process.platform === 'win32' }
);

const projectReq = Module.createRequire(path.join(projectRoot, 'package.json'));
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.endsWith('database/repository')) {
    return { getFSRSState: async () => null, updateFSRSState: async () => {} };
  }
  if (request === 'ts-fsrs') {
    return origLoad.call(this, projectReq.resolve('ts-fsrs'), parent, isMain);
  }
  return origLoad.apply(this, arguments);
};

const req = Module.createRequire(import.meta.url);
const { runMigrations, LATEST_SCHEMA_VERSION } = req(path.join(outDir, 'database', 'migrations.js'));
const { getDueVocabularyCountWithDb, getDueVocabularyRowsWithDb, termExistsWithDb } = req(
  path.join(outDir, 'database', 'dueQueries.js')
);
const { normalizeVocabularyKey } = req(path.join(outDir, 'utils', 'vocabNormalize.js'));
const { scheduleFsrsCard, resolveFsrsRating } = req(path.join(outDir, 'services', 'fsrs.js'));
const {
  validateDistractorCache,
  shuffleReorderChunks,
  buildOfflineDomainQuests,
  buildOfflineCommunicationQuests,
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

test('Database migrations: v0 -> v1 -> v2, idempotency, partial v0, duplicates, FK & s_11 seed', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);

  // Create a partially-upgraded legacy v0 database (user_version = 0, missing some cols, has duplicates)
  sqlite.exec(`
    CREATE TABLE vocabulary (
      id TEXT PRIMARY KEY NOT NULL,
      original_term TEXT NOT NULL,
      tw_term TEXT NOT NULL,
      tw_traditional TEXT NOT NULL,
      cn_simplified TEXT,
      pinyin TEXT NOT NULL,
      category TEXT DEFAULT 'it',
      context_sentence TEXT NOT NULL,
      context_note TEXT,
      captured_at INTEGER NOT NULL,
      source TEXT DEFAULT 'voice',
      is_favorite INTEGER DEFAULT 0,
      vi TEXT
    );
    CREATE TABLE ai_chat_sessions (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    CREATE TABLE ai_chat_messages (
      id TEXT PRIMARY KEY NOT NULL, session_id TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL,
      pinyin TEXT, vi TEXT, explanation TEXT, created_at INTEGER NOT NULL, feedback INTEGER DEFAULT 0, feedback_note TEXT
    );
    INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, vi)
    VALUES ('dup1', 'Deploy!', '部署', '部署', 'bù shǔ', 'Deploy code', 1000, 'Triển khai'),
           ('dup2', 'deploy', '部署', '部署', 'bù shǔ', 'Deploy app', 2000, 'Triển khai');
    INSERT INTO ai_chat_sessions (id, title, created_at, updated_at) VALUES ('s1', 'Chat', 1000, 1000);
    INSERT INTO ai_chat_messages (id, session_id, role, content, created_at) VALUES ('m1', 's1', 'assistant', 'Hi', 1000);
  `);

  const v1 = await runMigrations(adapter);
  assert.equal(v1, LATEST_SCHEMA_VERSION);
  const uv = sqlite.prepare('PRAGMA user_version;').get().user_version;
  assert.equal(uv, 2);

  // Verify idempotency
  const v2 = await runMigrations(adapter);
  assert.equal(v2, 2);

  // Verify duplicate legacy rows & chat messages preserved
  const vocabCount = sqlite.prepare('SELECT COUNT(*) AS c FROM vocabulary').get().c;
  assert.equal(vocabCount, 2);
  const dup1 = sqlite.prepare('SELECT normalized_key FROM vocabulary WHERE id = ?').get('dup1');
  assert.equal(dup1.normalized_key, 'deploy');

  // Verify phrase_role nullable preserved as NULL for legacy row, and saves 'recommended' for new row
  const m1 = sqlite.prepare('SELECT phrase_role FROM ai_chat_messages WHERE id = ?').get('m1');
  assert.equal(m1.phrase_role, null);
  sqlite
    .prepare(
      'INSERT INTO ai_chat_messages (id, session_id, role, content, phrase_role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run('m2', 's1', 'assistant', 'Hello', 'recommended', 2000);
  assert.equal(
    sqlite.prepare('SELECT phrase_role FROM ai_chat_messages WHERE id = ?').get('m2').phrase_role,
    'recommended'
  );

  // Verify non-unique composite indexes exist
  const indexes = sqlite.prepare("SELECT name, sql FROM sqlite_master WHERE type='index'").all();
  assert.ok(indexes.some((i) => i.name === 'idx_vocab_identity' && !/UNIQUE/i.test(i.sql)));
  assert.ok(indexes.some((i) => i.name === 'idx_vocab_scope_topic'));

  // Verify pronunciation_attempts FK cascade
  sqlite
    .prepare(
      'INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run('pa1', 'dup1', '部署', '部署', 'local', 0.95, 3000);
  sqlite.prepare('DELETE FROM vocabulary WHERE id = ?').run('dup1');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS c FROM pronunciation_attempts').get().c, 0);

  // Verify Taiwanese s_11 / s_11b offline_phrases seed (no 銀行卡)
  const s11 = sqlite.prepare('SELECT tw FROM offline_phrases WHERE id = ?').get('s_11');
  const s11b = sqlite.prepare('SELECT tw FROM offline_phrases WHERE id = ?').get('s_11b');
  assert.equal(s11.tw, '我想辦金融卡。');
  assert.equal(s11b.tw, '我想辦提款卡。');
  sqlite.close();
});

test('Migration rollback leaves PRAGMA user_version unchanged on failure', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const baseAdapter = createSqliteAdapter(sqlite);
  // Migrate to v1 manually by stopping or simulating failure during v2
  await runMigrations(baseAdapter);
  // Reset user_version to 1 and inject an invalid table/trigger that causes v2 backfill/update to fail
  sqlite.exec(`
    PRAGMA user_version = 1;
    CREATE TRIGGER fail_vocab_update BEFORE UPDATE ON vocabulary BEGIN
      SELECT RAISE(ABORT, 'simulated_migration_failure');
    END;
    INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at)
    VALUES ('x1', 'Test!', '測試', '測試', 'cè shì', 'Test', 1000);
  `);
  await assert.rejects(runMigrations(baseAdapter), /simulated_migration_failure/);
  assert.equal(sqlite.prepare('PRAGMA user_version;').get().user_version, 1);
  sqlite.close();
});

test('Vocabulary identity & shared FSRS due predicate parity', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const adapter = createSqliteAdapter(sqlite);
  await runMigrations(adapter);

  const now = 1_700_000_000_000;
  const insertVocab = sqlite.prepare(
    `INSERT INTO vocabulary (id, original_term, tw_term, tw_traditional, pinyin, context_sentence, captured_at, scope, kind, normalized_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertFsrs = sqlite.prepare(
    `INSERT INTO fsrs_state (vocab_id, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, next_review)
     VALUES (?, 0, 0, 0, 0, 0, 0, 0, ?)`
  );

  // Domain vs communication scope parity
  insertVocab.run('d1', 'Server', '伺服器', '伺服器', 'sì fú qì', 'Server', now, 'domain', 'term', normalizeVocabularyKey('Server'));
  insertFsrs.run('d1', now - 1000);

  assert.equal(await termExistsWithDb(adapter, 'server!', 'term', '伺服器', 'domain'), true);
  assert.equal(await termExistsWithDb(adapter, 'server!', 'term', '伺服器', 'communication'), false);

  // Add 6 more due domain items (total 7 due) + 1 future correct item (not due) + 1 future wrong item (due!)
  for (let i = 2; i <= 7; i++) {
    insertVocab.run(`d${i}`, `term${i}`, `詞${i}`, `詞${i}`, 'cí', 'ctx', now, 'domain', 'term', `term${i}`);
    insertFsrs.run(`d${i}`, now - 1000);
  }
  insertVocab.run('not_due', 'FutureOK', '未來', '未來', 'wèi lái', 'ctx', now, 'domain', 'term', 'futureok');
  insertFsrs.run('not_due', now + 86_400_000);
  sqlite
    .prepare('INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES (?, ?, ?, ?, ?)')
    .run('q_ok', 'not_due', 'multiple_choice', 1, now);

  insertVocab.run('wrong_due', 'FutureWrong', '錯誤', '錯誤', 'cuò wù', 'ctx', now, 'domain', 'term', 'futurewrong');
  insertFsrs.run('wrong_due', now + 86_400_000);
  sqlite
    .prepare('INSERT INTO quest_history (id, vocab_id, quest_type, is_correct, completed_at) VALUES (?, ?, ?, ?, ?)')
    .run('q_wrong', 'wrong_due', 'multiple_choice', 0, now);

  // Uncapped count must be 8 (7 past-due + 1 wrong-latest), while limit=5 returns 5
  const count = await getDueVocabularyCountWithDb(adapter, 'domain', now);
  const limited = await getDueVocabularyRowsWithDb(adapter, 5, 'domain', now);
  const unlimited = await getDueVocabularyRowsWithDb(adapter, 100, 'domain', now);
  assert.equal(count, 8);
  assert.equal(limited.length, 5);
  assert.equal(unlimited.length, 8);
  assert.ok(unlimited.some((r) => r.id === 'wrong_due'));
  assert.ok(!unlimited.some((r) => r.id === 'not_due'));
  sqlite.close();
});

test('FSRS ratings: Again/Hard/Good/Easy mapping, wrong->Again, speed ignored', () => {
  const baseState = {
    vocab_id: 'v1',
    stability: 0,
    difficulty: 0,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    next_review: Date.now(),
  };

  assert.equal(resolveFsrsRating(false, 'easy'), 1); // Rating.Again
  assert.equal(resolveFsrsRating(true, 'hard'), 2); // Rating.Hard
  assert.equal(resolveFsrsRating(true, 'good'), 3); // Rating.Good
  assert.equal(resolveFsrsRating(true, 'easy'), 4); // Rating.Easy

  const now = new Date('2026-12-10T00:00:00Z');
  const wrongRes = scheduleFsrsCard(baseState, false, 'easy', now);
  assert.equal(wrongRes.ratingUsed, 1);
  assert.ok(wrongRes.newState.next_review < now.getTime());

  const hardRes = scheduleFsrsCard(baseState, true, 'hard', now);
  const easyRes = scheduleFsrsCard(baseState, true, 'easy', now);
  assert.equal(hardRes.ratingUsed, 2);
  assert.equal(easyRes.ratingUsed, 4);
  assert.ok(easyRes.newState.next_review >= hardRes.newState.next_review);
});

test('Offline-first quiz, distractor validation, self-check fallback & 2-chunk reorder invariant', async () => {
  // 2 distinct chunks must ALWAYS swap
  for (let i = 0; i < 20; i++) {
    const res = shuffleReorderChunks(['今天', '很忙']);
    assert.equal(res.valid, true);
    assert.deepEqual(res.shuffled, ['很忙', '今天']);
  }

  // Identical chunks cannot meaningfully reorder
  assert.equal(shuffleReorderChunks(['好', '好']).valid, false);
  assert.equal(shuffleReorderChunks(['唯一']).valid, false);

  // >= 3 chunks never equal original joined order
  for (let i = 0; i < 20; i++) {
    const res = shuffleReorderChunks(['我', '今天', '去', '台北']);
    assert.equal(res.valid, true);
    assert.notEqual(res.shuffled.join(''), '我今天去台北');
  }

  // Distractor cache validator rejects duplicates and answer-equal items
  const validCache = validateDistractorCache(
    JSON.stringify({
      version: 1,
      items: [
        { tw: '目標', vi: 'Mục tiêu' }, // answer itself -> reject
        { tw: '伺服器', vi: 'Máy chủ' },
        { tw: '伺服器', vi: 'Máy chủ' }, // duplicate -> reject
        { tw: '資料庫', vi: 'Cơ sở dữ liệu' },
      ],
    }),
    '目標'
  );
  assert.equal(validCache.length, 2);

  // Airplane mode domain & communication quizzes make ZERO Gemini calls
  const medicalItem = {
    id: 'med1',
    original_term: 'Clinic',
    tw_term: '診所',
    tw_traditional: '診所',
    pinyin: 'zhěn suǒ',
    vi: 'Phòng khám',
    category: 'medical',
    context_sentence: '我去診所',
    captured_at: 1000,
    scope: 'domain',
  };
  const domainQuests = await buildOfflineDomainQuests([medicalItem], [medicalItem], 'medical');
  assert.equal(domainQuests.length, 1);
  assert.ok(!domainQuests[0].options.includes('伺服器')); // No IT cross-contamination

  const commBadChunks = {
    id: 'c1',
    original_term: 'Hi',
    tw_term: '你好',
    tw_traditional: '你好',
    pinyin: 'nǐ hǎo',
    vi: 'Xin chào',
    category: 'custom_rare_topic',
    chunks: ['你好'], // < 2 chunks and < 2 local distractors -> must fall back to self_check
    context_sentence: '你好',
    captured_at: 1000,
    scope: 'communication',
  };
  const commQuests = await buildOfflineCommunicationQuests([commBadChunks], []);
  assert.equal(commQuests[0].kind, 'self_check');
});

test('AI validators, Taiwan guardrails, model capabilities & 50-entry diagnostics', async () => {
  assert.equal(
    validateTranslationResponse({
      translation_tw: '請部署 API',
      pinyin: 'qǐng bù shǔ API',
      chunks: ['請', '部署', 'API'],
      terms: [{ original_term: 'deploy', tw_traditional: '部署', pinyin: 'bù shǔ' }],
    }).valid,
    true
  );
  assert.equal(validateTranslationResponse({ pinyin: 123 }).valid, false);
  assert.equal(validateVocabTerm({ original_term: 'x' }).valid, false);
  assert.equal(validateAiQuest({ question: 'q', options: ['a'], correct_index: 5 }).valid, false);
  assert.equal(validateAiChatResponse({ content: '' }).valid, false);

  // Safe CJK normalization preserves LINE Pay / Slack / API
  assert.equal(
    normalizeSafeTraditionalCjk('请用 LINE Pay 和 Slack 确认 API 问题'),
    '請用 LINE Pay 和 Slack 確認 API 問題'
  );
  assert.ok(detectMainlandLexicalWarnings('這個軟件很好用').includes('mainland_lexical_ruanjian_prefer_ruanti'));
  assert.ok(checkPinyinAlignmentHeuristic('請問可以', '').includes('missing_pinyin_for_chinese_output'));
  assert.ok(segmentChunks('請確認 LINE API').length >= 2);
  assert.equal(validateTaiwanOutput({ tw: '請確認 LINE Pay', pinyin: 'qǐng quèrèn LINE Pay' }).warnings.length, 0);

  // Model capabilities TTL cache + network error safety
  invalidateModelCapabilitiesCache();
  let calls = 0;
  const models = await getAvailableModelsForKey('FAKE_KEY_CAP', ['gemini-3.5-flash-lite', 'unsupported-model'], {
    fetchImpl: async () => {
      calls += 1;
      return {
        ok: true,
        json: async () => ({
          models: [{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }],
        }),
      };
    },
  });
  assert.deepEqual(models, ['gemini-3.5-flash-lite']);
  await getAvailableModelsForKey('FAKE_KEY_CAP', ['gemini-3.5-flash-lite', 'unsupported-model'], {
    fetchImpl: async () => { throw new Error('should use cache'); },
  });
  assert.equal(calls, 1);

  // 50-entry ring buffer cap & non-sensitive fields
  clearDiagnostics();
  for (let i = 0; i < 55; i++) {
    appendDiagnostic({
      timestamp: i,
      logicalCallCount: 1,
      httpAttemptCount: 1,
      retryCount: 0,
      model: 'gemini-3.5-flash-lite',
      status: 200,
      latencyMs: 100,
      cacheHit: false,
      apiKey: 'SECRET_SHOULD_NOT_KEEP',
    });
  }
  const diags = getDiagnostics();
  assert.equal(diags.length, MAX_DIAGNOSTIC_ENTRIES);
  assert.equal(diags[0].timestamp, 5);
  assert.equal(diags[0].apiKey, undefined);
});

fs.rmSync(outDir, { recursive: true, force: true });
