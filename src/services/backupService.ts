import { MigrationDbAdapter, LATEST_SCHEMA_VERSION } from '../database/migrations';
import { getDatabase, initDatabase } from '../database/schema';
import { findVocabularyByIdentityWithDb } from '../database/dueQueries';
import { sha256Hex } from '../utils/keyFingerprint';
import { normalizeVocabularyKey } from '../utils/vocabNormalize';
import { APP_LANGUAGE_SETTING_KEY, isSupportedAppLanguage } from '../i18n/locale';

export const BACKUP_FORMAT_VERSION = 1;
export const SUPPORTED_BACKUP_SCHEMA_VERSIONS = [3];
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB

export const APP_SETTINGS_ALLOWLIST = new Set<string>([
  'field',
  'user_custom_fields',
  'pinned_fields',
  'notif_evening_enabled',
  'notif_streak_enabled',
  'notif_morning_enabled',
  'quest_time',
  'streak',
  'last_streak_date',
  'auto_speak_enabled',
  'model_tier',
  'onboarding_done',
  'ai_chat_mode',
  APP_LANGUAGE_SETTING_KEY,
]);

function isValidCalendarDate(value: string): boolean {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
}

export function isValidRestorableSetting(key: string, value: string): boolean {
  if (!APP_SETTINGS_ALLOWLIST.has(key)) return false;
  if (key === 'ai_chat_mode') {
    return value === 'flash' || value === 'reasoning';
  }
  if (key === APP_LANGUAGE_SETTING_KEY) {
    return isSupportedAppLanguage(value);
  }
  if (key === 'user_custom_fields' || key === 'pinned_fields') {
    if (!value) return false;
    try {
      return Array.isArray(JSON.parse(value));
    } catch {
      return false;
    }
  }
  if (
    key === 'notif_evening_enabled' ||
    key === 'notif_streak_enabled' ||
    key === 'notif_morning_enabled' ||
    key === 'auto_speak_enabled' ||
    key === 'onboarding_done'
  ) {
    return value === '0' || value === '1' || value === 'true' || value === 'false';
  }
  if (key === 'quest_time') {
    const m = value.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return false;
    const h = Number(m[1]);
    const min = Number(m[2]);
    return h >= 0 && h <= 23 && min >= 0 && min <= 59;
  }
  if (key === 'streak') {
    return /^\d+$/.test(value.trim());
  }
  if (key === 'last_streak_date') {
    return value === '' || isValidCalendarDate(value);
  }
  return value.trim().length > 0;
}

export const BACKUP_ALLOWLISTED_TABLES = [
  'user_topics',
  'vocabulary',
  'fsrs_state',
  'quest_history',
  'conversation_sessions',
  'conversation_messages',
  'custom_scenarios',
  'phrase_corrections',
  'ai_chat_sessions',
  'ai_chat_messages',
  'ai_chat_feedback',
  'pronunciation_attempts',
  'app_settings',
] as const;

export type BackupTableName = (typeof BACKUP_ALLOWLISTED_TABLES)[number];

export interface DaiDaiBackupPayload {
  backup_format_version: number;
  schema_version: number;
  exported_at: number;
  app_version?: string;
  data: Record<BackupTableName, any[]>;
  checksum_sha256: string;
}

export interface RestoreSummary {
  inserted: number;
  overwrittenSettings: number;
  skippedDuplicate: number;
  preservedConflict: number;
  skippedOrphan: number;
  tableCounts: Partial<Record<BackupTableName, number>>;
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

/**
 * Compute SHA-256 over the canonical payload excluding `checksum_sha256`.
 * Note: SHA-256 provides integrity / tamper detection, NOT encryption.
 */
export function computeBackupChecksum(
  payloadWithoutChecksum: Omit<DaiDaiBackupPayload, 'checksum_sha256'>
): string {
  return sha256Hex(canonicalStringify(payloadWithoutChecksum));
}

export async function exportBackupPayloadWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync' | 'getFirstAsync'>,
  appVersion: string = '1.0.0',
  nowMs: number = Date.now()
): Promise<DaiDaiBackupPayload> {
  const versionRow = await db.getFirstAsync<{ user_version: number }>(`PRAGMA user_version;`);
  const schemaVersion = typeof versionRow?.user_version === 'number' ? versionRow.user_version : LATEST_SCHEMA_VERSION;

  const [
    user_topics,
    vocabulary,
    fsrs_state,
    quest_history,
    conversation_sessions,
    conversation_messages,
    custom_scenarios,
    phrase_corrections_raw,
    ai_chat_sessions,
    ai_chat_messages,
    ai_chat_feedback,
    pronunciation_attempts,
    app_settings_raw,
  ] = await Promise.all([
    db.getAllAsync<any>(`SELECT * FROM user_topics ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM vocabulary ORDER BY captured_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM fsrs_state ORDER BY vocab_id ASC`),
    db.getAllAsync<any>(`SELECT * FROM quest_history ORDER BY completed_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM conversation_sessions ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM conversation_messages ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM custom_scenarios ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM phrase_corrections ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM ai_chat_sessions ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM ai_chat_messages ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM ai_chat_feedback ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT * FROM pronunciation_attempts ORDER BY created_at ASC, id ASC`),
    db.getAllAsync<any>(`SELECT key, value FROM app_settings ORDER BY key ASC`),
  ]);

  // Sanitize portable backup: strip device-local audio URIs and allowlist benign settings only
  const phrase_corrections = phrase_corrections_raw.map((row) => ({
    ...row,
    audio_uri: null,
  }));
  const app_settings = app_settings_raw.filter((row) => APP_SETTINGS_ALLOWLIST.has(row.key));

  const basePayload: Omit<DaiDaiBackupPayload, 'checksum_sha256'> = {
    backup_format_version: BACKUP_FORMAT_VERSION,
    schema_version: schemaVersion,
    exported_at: nowMs,
    app_version: appVersion,
    data: {
      user_topics,
      vocabulary,
      fsrs_state,
      quest_history,
      conversation_sessions,
      conversation_messages,
      custom_scenarios,
      phrase_corrections,
      ai_chat_sessions,
      ai_chat_messages,
      ai_chat_feedback,
      pronunciation_attempts,
      app_settings,
    },
  };

  return {
    ...basePayload,
    checksum_sha256: computeBackupChecksum(basePayload),
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: DaiDaiBackupPayload;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Tệp sao lưu không đúng định dạng JSON đối tượng.' };
  }
  const p = raw as Record<string, unknown>;
  if (p.backup_format_version !== BACKUP_FORMAT_VERSION) {
    return { valid: false, error: `Phiên bản định dạng sao lưu không được hỗ trợ (${String(p.backup_format_version)}).` };
  }
  if (typeof p.schema_version !== 'number' || !SUPPORTED_BACKUP_SCHEMA_VERSIONS.includes(p.schema_version)) {
    return { valid: false, error: `Phiên bản cơ sở dữ liệu nguồn không được hỗ trợ (${String(p.schema_version)}).` };
  }
  if (typeof p.exported_at !== 'number' || !Number.isFinite(p.exported_at)) {
    return { valid: false, error: 'Thiếu dấu thời gian exported_at hợp lệ.' };
  }
  if (typeof p.checksum_sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(p.checksum_sha256)) {
    return { valid: false, error: 'Thiếu hoặc sai định dạng mã kiểm tra SHA-256.' };
  }
  if (!p.data || typeof p.data !== 'object' || Array.isArray(p.data)) {
    return { valid: false, error: 'Thiếu trường data trong tệp sao lưu.' };
  }

  const dataObj = p.data as Record<string, unknown>;
  const allowSet = new Set<string>(BACKUP_ALLOWLISTED_TABLES);
  for (const key of Object.keys(dataObj)) {
    if (!allowSet.has(key)) {
      return { valid: false, error: `Tệp sao lưu chứa bảng không hợp lệ: ${key}` };
    }
    if (!Array.isArray(dataObj[key])) {
      return { valid: false, error: `Dữ liệu bảng ${key} phải là mảng.` };
    }
  }
  for (const reqTable of BACKUP_ALLOWLISTED_TABLES) {
    if (!Array.isArray(dataObj[reqTable])) {
      return { valid: false, error: `Thiếu bảng bắt buộc trong bản sao lưu: ${reqTable}` };
    }
  }

  const payloadWithoutChecksum: Omit<DaiDaiBackupPayload, 'checksum_sha256'> = {
    backup_format_version: p.backup_format_version as number,
    schema_version: p.schema_version as number,
    exported_at: p.exported_at as number,
    ...(p.app_version !== undefined ? { app_version: String(p.app_version) } : {}),
    data: dataObj as Record<BackupTableName, any[]>,
  };

  const expectedHash = computeBackupChecksum(payloadWithoutChecksum);
  if (expectedHash !== p.checksum_sha256.toLowerCase()) {
    return { valid: false, error: 'Mã kiểm tra SHA-256 không khớp — tệp sao lưu có thể đã bị hỏng hoặc chỉnh sửa.' };
  }

  return { valid: true, payload: p as unknown as DaiDaiBackupPayload };
}

export async function restoreBackupPayloadWithDb(
  db: MigrationDbAdapter,
  rawPayload: unknown,
  generateId: () => string
): Promise<RestoreSummary> {
  const check = validateBackupPayload(rawPayload);
  if (!check.valid || !check.payload) {
    throw new Error(check.error || 'Bản sao lưu không hợp lệ.');
  }

  const { data } = check.payload;
  const summary: RestoreSummary = {
    inserted: 0,
    overwrittenSettings: 0,
    skippedDuplicate: 0,
    preservedConflict: 0,
    skippedOrphan: 0,
    tableCounts: {},
  };

  const bump = (tbl: BackupTableName) => {
    summary.tableCounts[tbl] = (summary.tableCounts[tbl] ?? 0) + 1;
  };

  await db.withTransactionAsync(async () => {
    // 1. user_topics
    for (const row of data.user_topics) {
      if (!row?.id || !row?.key || !row?.label) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(
        `SELECT id FROM user_topics WHERE id = ? OR key = ?`,
        [row.id, row.key]
      );
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO user_topics (id, key, label, icon, is_default, created_at, scope)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [row.id, row.key, row.label, row.icon ?? null, row.is_default ?? 0, row.created_at ?? Date.now(), row.scope ?? 'communication']
      );
      summary.inserted += 1;
      bump('user_topics');
    }

    // 2. vocabulary (4-tuple composite identity dedup + incoming ID -> local ID mapping)
    const vocabIdMap = new Map<string, string>();
    for (const row of data.vocabulary) {
      if (!row?.id || !row?.original_term || !row?.tw_traditional) {
        summary.skippedOrphan += 1;
        continue;
      }
      const scope = row.scope === 'communication' ? 'communication' : 'domain';
      const kind = row.kind === 'sentence' ? 'sentence' : 'term';
      const existing = await findVocabularyByIdentityWithDb(
        db,
        row.original_term,
        kind,
        row.tw_traditional,
        scope
      );
      if (existing) {
        vocabIdMap.set(row.id, existing.id);
        summary.skippedDuplicate += 1;
        continue;
      }

      const idTaken = await db.getFirstAsync<{ id: string }>(`SELECT id FROM vocabulary WHERE id = ?`, [row.id]);
      const localId = idTaken ? generateId() : row.id;
      const normKey = row.normalized_key || normalizeVocabularyKey(row.original_term);

      await db.runAsync(
        `INSERT INTO vocabulary (
          id, original_term, tw_term, tw_traditional, cn_simplified, pinyin, vi, category,
          context_sentence, context_note, captured_at, source, is_favorite, scope, kind, topic,
          chunks, natural_tw, natural_pinyin, natural_note, distractors_json, normalized_key
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          localId,
          row.original_term,
          row.tw_term || row.tw_traditional,
          row.tw_traditional,
          row.cn_simplified ?? null,
          row.pinyin ?? '',
          row.vi ?? null,
          row.category ?? 'general',
          row.context_sentence ?? row.tw_traditional,
          row.context_note ?? null,
          row.captured_at ?? Date.now(),
          row.source ?? 'voice',
          row.is_favorite ?? 0,
          scope,
          kind,
          row.topic ?? 'other',
          row.chunks ?? null,
          row.natural_tw ?? null,
          row.natural_pinyin ?? null,
          row.natural_note ?? null,
          row.distractors_json ?? null,
          normKey,
        ]
      );
      vocabIdMap.set(row.id, localId);
      summary.inserted += 1;
      bump('vocabulary');
    }

    // 3. fsrs_state (conservative conflict policy: never overwrite existing local FSRS progress)
    for (const row of data.fsrs_state) {
      const mappedVocabId = row?.vocab_id ? vocabIdMap.get(row.vocab_id) : undefined;
      if (!mappedVocabId) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ vocab_id: string }>(
        `SELECT vocab_id FROM fsrs_state WHERE vocab_id = ?`,
        [mappedVocabId]
      );
      if (existing) {
        summary.preservedConflict += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO fsrs_state (vocab_id, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review, next_review)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          mappedVocabId,
          row.stability ?? 0,
          row.difficulty ?? 0,
          row.elapsed_days ?? 0,
          row.scheduled_days ?? 0,
          row.reps ?? 0,
          row.lapses ?? 0,
          row.state ?? 0,
          row.last_review ?? null,
          row.next_review ?? Date.now(),
        ]
      );
      summary.inserted += 1;
      bump('fsrs_state');
    }

    // 4. quest_history
    for (const row of data.quest_history) {
      const mappedVocabId = row?.vocab_id ? vocabIdMap.get(row.vocab_id) : undefined;
      if (!row?.id || !mappedVocabId) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM quest_history WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO quest_history (id, vocab_id, quest_type, answer_given, correct_index, is_correct, time_taken_ms, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          mappedVocabId,
          row.quest_type ?? 'multiple_choice',
          row.answer_given ?? null,
          row.correct_index ?? null,
          row.is_correct ?? 0,
          row.time_taken_ms ?? null,
          row.completed_at ?? Date.now(),
        ]
      );
      summary.inserted += 1;
      bump('quest_history');
    }

    // 5. pronunciation_attempts
    for (const row of data.pronunciation_attempts) {
      const mappedVocabId = row?.vocab_id ? vocabIdMap.get(row.vocab_id) : undefined;
      if (!row?.id || !mappedVocabId) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM pronunciation_attempts WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, radar_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          mappedVocabId,
          row.target_tw ?? '',
          row.transcribed_tw ?? '',
          row.stt_source ?? 'local',
          row.score ?? 0,
          row.radar_json ?? null,
          row.created_at ?? Date.now(),
        ]
      );
      summary.inserted += 1;
      bump('pronunciation_attempts');
    }

    // 6. conversation_sessions & conversation_messages
    const convSessionSet = new Set<string>(
      (await db.getAllAsync<{ id: string }>(`SELECT id FROM conversation_sessions`)).map((r) => r.id)
    );
    for (const row of data.conversation_sessions) {
      if (!row?.id || !row?.title) {
        summary.skippedOrphan += 1;
        continue;
      }
      if (convSessionSet.has(row.id)) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO conversation_sessions (id, title, created_at, updated_at, turn_count) VALUES (?, ?, ?, ?, ?)`,
        [row.id, row.title, row.created_at ?? Date.now(), row.updated_at ?? Date.now(), row.turn_count ?? 0]
      );
      convSessionSet.add(row.id);
      summary.inserted += 1;
      bump('conversation_sessions');
    }
    for (const row of data.conversation_messages) {
      if (!row?.id || !row?.session_id || !convSessionSet.has(row.session_id)) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM conversation_messages WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO conversation_messages (
          id, session_id, sender, spoken_text, translation_tw, translation_vi, translation_en,
          pinyin, natural_tw, natural_pinyin, natural_note, chunks, terms, field, created_at, is_saved
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          row.session_id,
          row.sender ?? 'me',
          row.spoken_text ?? '',
          row.translation_tw ?? '',
          row.translation_vi ?? '',
          row.translation_en ?? '',
          row.pinyin ?? '',
          row.natural_tw ?? null,
          row.natural_pinyin ?? null,
          row.natural_note ?? null,
          row.chunks ?? null,
          row.terms ?? null,
          row.field ?? null,
          row.created_at ?? Date.now(),
          row.is_saved ?? 0,
        ]
      );
      summary.inserted += 1;
      bump('conversation_messages');
    }

    // 7. custom_scenarios
    for (const row of data.custom_scenarios) {
      if (!row?.id || !row?.title || !row?.turns_json) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM custom_scenarios WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO custom_scenarios (id, title, prompt, topic, turns_json, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [row.id, row.title, row.prompt ?? '', row.topic ?? null, row.turns_json, row.created_at ?? Date.now()]
      );
      summary.inserted += 1;
      bump('custom_scenarios');
    }

    // 8. phrase_corrections (audio_uri strictly null for portability)
    for (const row of data.phrase_corrections) {
      if (!row?.id || !row?.original_phrase || !row?.native_sample) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM phrase_corrections WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO phrase_corrections (id, original_phrase, native_sample, audio_uri, reason, field_key, created_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?)`,
        [row.id, row.original_phrase, row.native_sample, row.reason ?? null, row.field_key ?? null, row.created_at ?? Date.now()]
      );
      summary.inserted += 1;
      bump('phrase_corrections');
    }

    // 9. ai_chat_sessions, ai_chat_messages, ai_chat_feedback
    const chatSessionSet = new Set<string>(
      (await db.getAllAsync<{ id: string }>(`SELECT id FROM ai_chat_sessions`)).map((r) => r.id)
    );
    for (const row of data.ai_chat_sessions) {
      if (!row?.id || !row?.title) {
        summary.skippedOrphan += 1;
        continue;
      }
      if (chatSessionSet.has(row.id)) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO ai_chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)`,
        [row.id, row.title, row.created_at ?? Date.now(), row.updated_at ?? Date.now()]
      );
      chatSessionSet.add(row.id);
      summary.inserted += 1;
      bump('ai_chat_sessions');
    }

    const chatMsgSet = new Set<string>(
      (await db.getAllAsync<{ id: string }>(`SELECT id FROM ai_chat_messages`)).map((r) => r.id)
    );
    for (const row of data.ai_chat_messages) {
      if (!row?.id || !row?.session_id || !chatSessionSet.has(row.session_id)) {
        summary.skippedOrphan += 1;
        continue;
      }
      if (chatMsgSet.has(row.id)) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO ai_chat_messages (
          id, session_id, role, content, tw, pinyin, vi, explanation, phrase_role, metadata, created_at, feedback, feedback_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          row.session_id,
          row.role ?? 'assistant',
          row.content ?? '',
          row.tw ?? null,
          row.pinyin ?? null,
          row.vi ?? null,
          row.explanation ?? null,
          row.phrase_role ?? null,
          row.metadata ?? null,
          row.created_at ?? Date.now(),
          row.feedback ?? 0,
          row.feedback_note ?? null,
        ]
      );
      chatMsgSet.add(row.id);
      summary.inserted += 1;
      bump('ai_chat_messages');
    }

    for (const row of data.ai_chat_feedback) {
      if (!row?.id || !row?.message_id || !chatMsgSet.has(row.message_id)) {
        summary.skippedOrphan += 1;
        continue;
      }
      const existing = await db.getFirstAsync<{ id: string }>(`SELECT id FROM ai_chat_feedback WHERE id = ?`, [row.id]);
      if (existing) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT INTO ai_chat_feedback (id, message_id, original_query, bot_response, user_correction, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [row.id, row.message_id, row.original_query ?? '', row.bot_response ?? '', row.user_correction ?? '', row.reason ?? null, row.created_at ?? Date.now()]
      );
      summary.inserted += 1;
      bump('ai_chat_feedback');
    }

    // 10. allowlisted app_settings (explicit restore semantics: valid incoming portable settings replace local/seeded defaults;
    // identical values count as skippedDuplicate; invalid or omitted keys preserve existing local values)
    for (const row of data.app_settings) {
      if (!row?.key || !APP_SETTINGS_ALLOWLIST.has(row.key)) {
        continue;
      }
      if (row.key === 'last_streak_date' && typeof row.value !== 'string') {
        continue;
      }
      const incomingVal = String(row.value ?? '');
      if (!isValidRestorableSetting(row.key, incomingVal)) {
        continue;
      }
      const existing = await db.getFirstAsync<{ value: string }>(`SELECT value FROM app_settings WHERE key = ?`, [row.key]);
      if (existing && existing.value === incomingVal) {
        summary.skippedDuplicate += 1;
        continue;
      }
      await db.runAsync(
        `INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`,
        [row.key, incomingVal]
      );
      if (existing && existing.value !== '') {
        summary.overwrittenSettings += 1;
      } else {
        summary.inserted += 1;
      }
      bump('app_settings');
    }
  });

  return summary;
}

export async function exportAndShareBackupFile(): Promise<{
  shared: boolean;
  fileUri: string;
  message: string;
}> {
  await initDatabase();
  const db = getDatabase();
  const payload = await exportBackupPayloadWithDb(db);

  const FileSystem = require('expo-file-system/legacy');
  const Sharing = require('expo-sharing');

  const d = new Date(payload.exported_at);
  const stamp =
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-` +
    `${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) {
    throw new Error('Không truy cập được thư mục lưu trữ nội bộ.');
  }
  const fileUri = `${baseDir}daidai-backup-${stamp}.json`;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload, null, 2));

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return {
      shared: false,
      fileUri,
      message: 'Đã lưu bản sao lưu cục bộ, nhưng thiết bị không hỗ trợ hộp thoại chia sẻ.',
    };
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle: 'Xuất bản sao lưu DaiDai',
    UTI: 'public.json',
  });
  return {
    shared: true,
    fileUri,
    message: 'Đã xuất bản sao lưu JSON (SHA-256 kiểm toàn vẹn, không bao gồm API key/token/audio).',
  };
}

export async function pickAndRestoreBackupFile(): Promise<{
  cancelled: boolean;
  summary?: RestoreSummary;
}> {
  const DocumentPicker = require('expo-document-picker');
  const FileSystem = require('expo-file-system/legacy');
  const { v4: uuidv4 } = require('uuid');

  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { cancelled: true };
  }

  const asset = result.assets[0];
  if (typeof asset.size === 'number' && asset.size > MAX_BACKUP_BYTES) {
    throw new Error('Tệp sao lưu vượt quá giới hạn kích thước cho phép (10 MB).');
  }

  const content = await FileSystem.readAsStringAsync(asset.uri);
  if (content.length > MAX_BACKUP_BYTES) {
    throw new Error('Nội dung tệp sao lưu vượt quá giới hạn 10 MB.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Không thể phân tích cú pháp JSON từ tệp đã chọn.');
  }

  await initDatabase();
  const db = getDatabase();
  const summary = await restoreBackupPayloadWithDb(db, parsed, () => uuidv4());
  return { cancelled: false, summary };
}
