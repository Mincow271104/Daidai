import { MigrationDbAdapter } from './migrations';
import { VocabularyItem } from '../types';
import { normalizeTraditionalTw, normalizeVocabularyKey } from '../utils/vocabNormalize';

/**
 * Shared FSRS due predicate:
 * An item is due if its scheduled next_review <= now (or FSRS state is missing),
 * OR if its latest quest_history record has is_correct = 0.
 */
export const DUE_PREDICATE_SQL = `(
  COALESCE(f.next_review, 0) <= ?
  OR (
    SELECT q.is_correct
    FROM quest_history q
    WHERE q.vocab_id = v.id
    ORDER BY q.completed_at DESC, q.rowid DESC
    LIMIT 1
  ) = 0
)`;

export function buildStatusCaseSql(): string {
  return `CASE WHEN ${DUE_PREDICATE_SQL} THEN 'review' ELSE 'not_due' END AS status`;
}

export async function getDueVocabularyCountWithDb(
  db: Pick<MigrationDbAdapter, 'getFirstAsync'>,
  scope?: 'domain' | 'communication',
  now: number = Date.now()
): Promise<number> {
  let sql = `
    SELECT COUNT(*) AS cnt
    FROM vocabulary v
    LEFT JOIN fsrs_state f ON v.id = f.vocab_id
    WHERE ${DUE_PREDICATE_SQL}
  `;
  const params: any[] = [now];
  if (scope) {
    sql += ` AND COALESCE(v.scope, 'domain') = ?`;
    params.push(scope);
  }
  const row = await db.getFirstAsync<{ cnt: number }>(sql, params);
  return row?.cnt ?? 0;
}

export async function getDueVocabularyRowsWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  limit: number = 5,
  scope?: 'domain' | 'communication',
  now: number = Date.now()
): Promise<any[]> {
  let sql = `
    SELECT v.*,
      'review' AS status
    FROM vocabulary v
    LEFT JOIN fsrs_state f ON v.id = f.vocab_id
    WHERE ${DUE_PREDICATE_SQL}
  `;
  const params: any[] = [now];
  if (scope) {
    sql += ` AND COALESCE(v.scope, 'domain') = ?`;
    params.push(scope);
  }
  sql += `
    ORDER BY
      CASE WHEN (
        SELECT q.is_correct FROM quest_history q
        WHERE q.vocab_id = v.id
        ORDER BY q.completed_at DESC, q.rowid DESC LIMIT 1
      ) = 0 THEN 0 ELSE 1 END,
      COALESCE(f.next_review, 0) ASC
    LIMIT ?
  `;
  params.push(limit);
  return db.getAllAsync<any>(sql, params);
}

/**
 * Find an existing vocabulary row matching the strict 4-field identity tuple:
 * (scope, kind, normalized_key, tw_traditional).
 *
 * Contract:
 * - Requires both a non-empty normalized original term AND a non-empty tw_traditional.
 * - Returns null (safe incomplete-identity result) if either is missing.
 * - Matches strictly on tw_traditional (never falls back to tw_term or OR matching).
 */
export async function findVocabularyByIdentityWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  originalTerm: string,
  kind: 'term' | 'sentence' = 'term',
  twTraditional?: string,
  scope: 'domain' | 'communication' = 'domain'
): Promise<any | null> {
  const norm = normalizeVocabularyKey(originalTerm);
  const normTw = normalizeTraditionalTw(twTraditional || '');
  if (!norm || !normTw) return null;

  const rows = await db.getAllAsync<any>(
    `SELECT * FROM vocabulary
     WHERE COALESCE(scope, 'domain') = ?
       AND COALESCE(kind, 'term') = ?
       AND COALESCE(normalized_key, '') IN (?, '')`,
    [scope, kind, norm]
  );

  for (const r of rows) {
    const rowNorm = r.normalized_key || normalizeVocabularyKey(r.original_term);
    if (rowNorm !== norm) continue;
    const rTw = normalizeTraditionalTw(r.tw_traditional || '');
    if (rTw && rTw === normTw) {
      return r;
    }
  }
  return null;
}

/**
 * Check whether a vocabulary item exists using the strict 4-field identity tuple:
 * (scope, kind, normalized_key, tw_traditional).
 * Returns false if twTraditional is missing/empty (never guesses or falls back to tw_term).
 */
export async function termExistsWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  originalTerm: string,
  kind?: 'term' | 'sentence',
  twTraditional?: string,
  scope?: 'domain' | 'communication'
): Promise<boolean> {
  const match = await findVocabularyByIdentityWithDb(
    db,
    originalTerm,
    kind ?? 'term',
    twTraditional,
    scope ?? 'domain'
  );
  return match !== null;
}

/**
 * Transactional duplicate-safe vocabulary insertion using the strict 4-field identity tuple:
 * (scope, kind, normalized_key, tw_traditional).
 * Uses item.tw_traditional directly (never substitutes item.tw_term).
 * Returns the existing record (preserving ID, FSRS state, quest history & metadata) if a duplicate exists.
 */
export async function insertVocabularyWithDb(
  db: MigrationDbAdapter,
  item: Omit<VocabularyItem, 'id' | 'captured_at'>,
  generateId: () => string
): Promise<{ row: any; inserted: boolean }> {
  const scope = item.scope ?? 'domain';
  const kind = item.kind ?? 'term';
  const topic = item.topic && item.topic.trim() ? item.topic.trim() : 'other';
  const normalized_key = item.normalized_key || normalizeVocabularyKey(item.original_term);
  const twTarget = item.tw_traditional || '';
  const chunksJson = item.chunks && item.chunks.length > 0 ? JSON.stringify(item.chunks) : null;

  let resultRow: any = null;
  let wasInserted = false;

  await db.withTransactionAsync(async () => {
    const existing = await findVocabularyByIdentityWithDb(
      db,
      item.original_term,
      kind,
      twTarget,
      scope
    );
    if (existing) {
      resultRow = existing;
      wasInserted = false;
      return;
    }

    const id = generateId();
    const captured_at = Date.now();

    await db.runAsync(
      `INSERT INTO vocabulary (
        id, original_term, tw_term, tw_traditional, cn_simplified, pinyin, vi, category,
        context_sentence, context_note, captured_at, source, scope, kind, topic, chunks,
        natural_tw, natural_pinyin, natural_note, distractors_json, normalized_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        item.original_term,
        item.tw_term,
        item.tw_traditional,
        item.cn_simplified ?? null,
        item.pinyin,
        item.vi ?? null,
        item.category ?? 'general',
        item.context_sentence,
        item.context_note ?? null,
        captured_at,
        item.source ?? 'voice',
        scope,
        kind,
        topic,
        chunksJson,
        item.natural_tw ?? null,
        item.natural_pinyin ?? null,
        item.natural_note ?? null,
        item.distractors_json ?? null,
        normalized_key,
      ]
    );

    const nextReview = captured_at;
    await db.runAsync(
      `INSERT INTO fsrs_state (vocab_id, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, state, last_review, next_review)
       VALUES (?, 0, 0, 0, 0, 0, 0, 0, ?, ?)`,
      [id, null, nextReview]
    );

    resultRow = {
      id,
      captured_at,
      ...item,
      chunks: chunksJson,
      scope,
      kind,
      topic,
      normalized_key,
    };
    wasInserted = true;
  });

  return { row: resultRow, inserted: wasInserted };
}
