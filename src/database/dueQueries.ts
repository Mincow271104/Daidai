import { MigrationDbAdapter } from './migrations';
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
  return `CASE WHEN ${DUE_PREDICATE_SQL} THEN 'review' ELSE 'mastered' END AS status`;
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
 * Scope- and kind-aware duplicate check using normalized_key and Traditional Chinese identity.
 */
export async function termExistsWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  originalTerm: string,
  kind?: 'term' | 'sentence',
  twTraditional?: string,
  scope?: 'domain' | 'communication'
): Promise<boolean> {
  const norm = normalizeVocabularyKey(originalTerm);
  const normTw = normalizeTraditionalTw(twTraditional || '');
  if (!norm && !normTw) return false;

  const conditions: string[] = [];
  const params: any[] = [];
  if (kind) {
    conditions.push(`COALESCE(kind, 'term') = ?`);
    params.push(kind);
  }
  if (scope) {
    conditions.push(`COALESCE(scope, 'domain') = ?`);
    params.push(scope);
  }

  let sql = `SELECT original_term, normalized_key, tw_traditional, tw_term FROM vocabulary`;
  if (conditions.length > 0) {
    sql += ` WHERE ` + conditions.join(' AND ');
  }

  const rows = await db.getAllAsync<{
    original_term: string;
    normalized_key?: string | null;
    tw_traditional?: string | null;
    tw_term?: string | null;
  }>(sql, params);

  return rows.some((r) => {
    const rowNorm = r.normalized_key || normalizeVocabularyKey(r.original_term);
    if (norm && rowNorm === norm) return true;
    if (normTw) {
      const rTw = normalizeTraditionalTw(r.tw_traditional || '');
      const rTwTerm = normalizeTraditionalTw(r.tw_term || '');
      if (rTw === normTw || rTwTerm === normTw) return true;
    }
    return false;
  });
}
