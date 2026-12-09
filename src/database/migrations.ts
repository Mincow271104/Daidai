import { OFFLINE_PHRASES } from '../constants/offlinePhrases';
import { DEFAULT_TOPICS } from '../constants/topics';
import { normalizeSearchText } from '../utils/similarity';
import { normalizeVocabularyKey } from '../utils/vocabNormalize';

export interface MigrationDbAdapter {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: any): Promise<any>;
  getAllAsync<T = any>(sql: string, params?: any): Promise<T[]>;
  getFirstAsync<T = any>(sql: string, params?: any): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export const LATEST_SCHEMA_VERSION = 3;

async function getTableColumns(db: MigrationDbAdapter, tableName: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tableName});`);
  return new Set(rows.map((r) => r.name));
}

async function getUserVersion(db: MigrationDbAdapter): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(`PRAGMA user_version;`);
  return typeof row?.user_version === 'number' ? row.user_version : 0;
}

const BASELINE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS vocabulary (
    id TEXT PRIMARY KEY NOT NULL,
    original_term TEXT NOT NULL,
    tw_term TEXT NOT NULL,
    tw_traditional TEXT NOT NULL,
    cn_simplified TEXT,
    pinyin TEXT NOT NULL,
    vi TEXT,
    category TEXT DEFAULT 'general',
    context_sentence TEXT NOT NULL,
    context_note TEXT,
    captured_at INTEGER NOT NULL,
    source TEXT DEFAULT 'voice',
    is_favorite INTEGER DEFAULT 0,
    scope TEXT DEFAULT 'domain',
    kind TEXT DEFAULT 'term',
    topic TEXT,
    chunks TEXT,
    natural_tw TEXT,
    natural_pinyin TEXT,
    natural_note TEXT
  );

  CREATE TABLE IF NOT EXISTS fsrs_state (
    vocab_id TEXT PRIMARY KEY NOT NULL,
    stability REAL DEFAULT 0,
    difficulty REAL DEFAULT 0,
    elapsed_days REAL DEFAULT 0,
    scheduled_days REAL DEFAULT 0,
    reps INTEGER DEFAULT 0,
    lapses INTEGER DEFAULT 0,
    state INTEGER DEFAULT 0,
    last_review INTEGER,
    next_review INTEGER NOT NULL,
    FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quest_history (
    id TEXT PRIMARY KEY NOT NULL,
    vocab_id TEXT NOT NULL,
    quest_type TEXT NOT NULL,
    answer_given INTEGER,
    correct_index INTEGER,
    is_correct INTEGER NOT NULL,
    time_taken_ms INTEGER,
    completed_at INTEGER NOT NULL,
    FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS conversation_messages (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL,
    sender TEXT NOT NULL,
    spoken_text TEXT NOT NULL,
    translation_tw TEXT NOT NULL,
    translation_vi TEXT NOT NULL,
    translation_en TEXT NOT NULL,
    pinyin TEXT NOT NULL,
    natural_tw TEXT,
    natural_pinyin TEXT,
    natural_note TEXT,
    chunks TEXT,
    terms TEXT,
    field TEXT,
    created_at INTEGER NOT NULL,
    is_saved INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS conversation_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    turn_count INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_cache (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS phrase_corrections (
    id TEXT PRIMARY KEY NOT NULL,
    original_phrase TEXT NOT NULL,
    native_sample TEXT NOT NULL,
    audio_uri TEXT,
    reason TEXT,
    field_key TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_scenarios (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    topic TEXT,
    turns_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS offline_phrases (
    id TEXT PRIMARY KEY NOT NULL,
    vi TEXT NOT NULL,
    tw TEXT NOT NULL,
    pinyin TEXT NOT NULL,
    en TEXT,
    category TEXT NOT NULL,
    keywords TEXT,
    normalized_vi TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_topics (
    id TEXT PRIMARY KEY NOT NULL,
    key TEXT UNIQUE NOT NULL,
    label TEXT NOT NULL,
    icon TEXT,
    is_default INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    scope TEXT DEFAULT 'communication'
  );

  CREATE TABLE IF NOT EXISTS ai_chat_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    tw TEXT,
    pinyin TEXT,
    vi TEXT,
    explanation TEXT,
    metadata TEXT,
    created_at INTEGER NOT NULL,
    feedback INTEGER DEFAULT 0,
    feedback_note TEXT,
    FOREIGN KEY (session_id) REFERENCES ai_chat_sessions(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS ai_chat_feedback (
    id TEXT PRIMARY KEY NOT NULL,
    message_id TEXT NOT NULL,
    original_query TEXT NOT NULL,
    bot_response TEXT NOT NULL,
    user_correction TEXT NOT NULL,
    reason TEXT,
    created_at INTEGER NOT NULL
  );
`;

async function migrateV0ToV1(db: MigrationDbAdapter): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(BASELINE_TABLES_SQL);

    // 1. vocabulary legacy columns
    const vocabCols = await getTableColumns(db, 'vocabulary');
    const vocabAdditions: Array<[string, string]> = [
      ['vi', 'TEXT'],
      ['scope', "TEXT DEFAULT 'domain'"],
      ['kind', "TEXT DEFAULT 'term'"],
      ['topic', 'TEXT'],
      ['chunks', 'TEXT'],
      ['natural_tw', 'TEXT'],
      ['natural_pinyin', 'TEXT'],
      ['natural_note', 'TEXT'],
    ];
    for (const [col, def] of vocabAdditions) {
      if (!vocabCols.has(col)) {
        await db.runAsync(`ALTER TABLE vocabulary ADD COLUMN ${col} ${def};`);
      }
    }
    await db.runAsync(`UPDATE vocabulary SET scope = 'domain' WHERE scope IS NULL;`);
    await db.runAsync(`UPDATE vocabulary SET kind = 'term' WHERE kind IS NULL;`);
    await db.runAsync(`CREATE INDEX IF NOT EXISTS idx_vocab_scope ON vocabulary(scope);`);

    // 2. conversation_messages legacy columns
    const convCols = await getTableColumns(db, 'conversation_messages');
    if (!convCols.has('terms')) {
      await db.runAsync(`ALTER TABLE conversation_messages ADD COLUMN terms TEXT;`);
    }
    if (!convCols.has('field')) {
      await db.runAsync(`ALTER TABLE conversation_messages ADD COLUMN field TEXT;`);
      await db.runAsync(`UPDATE conversation_messages SET field = 'it' WHERE field IS NULL;`);
    }

    // 3. user_topics legacy columns & safe prefixing
    const topicCols = await getTableColumns(db, 'user_topics');
    if (!topicCols.has('scope')) {
      await db.runAsync(`ALTER TABLE user_topics ADD COLUMN scope TEXT DEFAULT 'communication';`);
    }
    await db.runAsync(`UPDATE user_topics SET scope = 'communication' WHERE is_default = 1;`);
    await db.runAsync(
      `UPDATE user_topics SET key = 'd_' || key WHERE scope = 'domain' AND key NOT LIKE 'd_%' AND key NOT LIKE 'ud_%';`
    );
    await db.runAsync(
      `UPDATE vocabulary SET topic = 'd_' || topic WHERE scope = 'domain' AND topic NOT LIKE 'd_%' AND topic NOT LIKE 'ud_%' AND topic != 'other' AND topic IS NOT NULL;`
    );

    // 4. ai_chat_messages legacy columns
    const chatCols = await getTableColumns(db, 'ai_chat_messages');
    if (!chatCols.has('tw')) {
      await db.runAsync(`ALTER TABLE ai_chat_messages ADD COLUMN tw TEXT;`);
    }
    if (!chatCols.has('metadata')) {
      await db.runAsync(`ALTER TABLE ai_chat_messages ADD COLUMN metadata TEXT;`);
    }

    // 5. FSRS state invariant fix
    await db.runAsync(`UPDATE fsrs_state SET difficulty = 0 WHERE state = 0 AND stability = 0;`);

    // 6. Default settings & default topics
    const defaultSettings: Array<[string, string]> = [
      ['quest_time', '20:30'],
      ['streak', '0'],
      ['last_streak_date', ''],
      ['onboarding_done', '0'],
      ['auto_speak_enabled', '1'],
      ['gemini_keys', ''],
      ['model_tier', 'medium'],
    ];
    for (const [k, v] of defaultSettings) {
      await db.runAsync(`INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);`, [k, v]);
    }

    for (const t of DEFAULT_TOPICS) {
      await db.runAsync(
        `INSERT OR IGNORE INTO user_topics (id, key, label, icon, is_default, created_at, scope)
         VALUES (?, ?, ?, ?, 1, ?, 'communication');`,
        [`default_${t.key}`, t.key, t.label, t.icon || null, 1700000000000]
      );
    }

    await db.execAsync(`PRAGMA user_version = 1;`);
  });
}

async function migrateV1ToV2(db: MigrationDbAdapter): Promise<void> {
  await db.withTransactionAsync(async () => {
    // 1. ai_chat_messages.phrase_role (nullable)
    const chatCols = await getTableColumns(db, 'ai_chat_messages');
    if (!chatCols.has('phrase_role')) {
      await db.runAsync(`ALTER TABLE ai_chat_messages ADD COLUMN phrase_role TEXT;`);
    }

    // 2. vocabulary.distractors_json and vocabulary.normalized_key
    const vocabCols = await getTableColumns(db, 'vocabulary');
    if (!vocabCols.has('distractors_json')) {
      await db.runAsync(`ALTER TABLE vocabulary ADD COLUMN distractors_json TEXT;`);
    }
    if (!vocabCols.has('normalized_key')) {
      await db.runAsync(`ALTER TABLE vocabulary ADD COLUMN normalized_key TEXT;`);
    }

    // 3. Backfill normalized_key deterministically without deleting duplicate legacy rows
    const vocabRows = await db.getAllAsync<{ id: string; original_term: string; normalized_key: string | null }>(
      `SELECT id, original_term, normalized_key FROM vocabulary;`
    );
    for (const row of vocabRows) {
      const expected = normalizeVocabularyKey(row.original_term);
      if (row.normalized_key !== expected) {
        await db.runAsync(`UPDATE vocabulary SET normalized_key = ? WHERE id = ?;`, [expected, row.id]);
      }
    }

    // 4. Non-unique composite indexes
    await db.runAsync(
      `CREATE INDEX IF NOT EXISTS idx_vocab_identity ON vocabulary(scope, kind, normalized_key);`
    );
    await db.runAsync(
      `CREATE INDEX IF NOT EXISTS idx_vocab_scope_topic ON vocabulary(scope, topic);`
    );

    // 5. pronunciation_attempts table
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pronunciation_attempts (
        id TEXT PRIMARY KEY NOT NULL,
        vocab_id TEXT NOT NULL,
        target_tw TEXT NOT NULL,
        transcribed_tw TEXT NOT NULL,
        stt_source TEXT NOT NULL,
        score REAL NOT NULL,
        radar_json TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (vocab_id) REFERENCES vocabulary(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_pronunciation_vocab ON pronunciation_attempts(vocab_id, created_at DESC);
    `);

    // 6. Seed/update approved Taiwanese offline_phrases (including s_11 -> 金融卡 & s_11b -> 提款卡)
    for (const phrase of OFFLINE_PHRASES) {
      const norm = normalizeSearchText(phrase.vi);
      await db.runAsync(
        `INSERT OR REPLACE INTO offline_phrases (id, vi, tw, pinyin, en, category, keywords, normalized_vi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          phrase.id,
          phrase.vi,
          phrase.tw,
          phrase.pinyin,
          phrase.en || null,
          phrase.category,
          JSON.stringify(phrase.keywords || []),
          norm,
        ]
      );
    }

    await db.execAsync(`PRAGMA user_version = 2;`);
  });
}

async function migrateV2ToV3(db: MigrationDbAdapter): Promise<void> {
  await db.withTransactionAsync(async () => {
    // Non-unique 4-tuple identity index without modifying or deleting legacy duplicate rows
    await db.runAsync(
      `CREATE INDEX IF NOT EXISTS idx_vocab_identity_tw ON vocabulary(scope, kind, normalized_key, tw_traditional);`
    );
    await db.execAsync(`PRAGMA user_version = 3;`);
  });
}

/**
 * Run versioned, idempotent, transactional SQLite migrations.
 * Propagates errors on failure without setting PRAGMA user_version.
 */
export async function runMigrations(db: MigrationDbAdapter): Promise<number> {
  await db.execAsync(`PRAGMA foreign_keys = ON;`);
  let version = await getUserVersion(db);

  if (version < 1) {
    await migrateV0ToV1(db);
    version = await getUserVersion(db);
  }
  if (version < 2) {
    await migrateV1ToV2(db);
    version = await getUserVersion(db);
  }
  if (version < 3) {
    await migrateV2ToV3(db);
    version = await getUserVersion(db);
  }

  return version;
}
