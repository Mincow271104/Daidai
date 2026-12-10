import { MigrationDbAdapter } from './migrations';
import { getDatabase, initDatabase } from './schema';

export interface PronunciationAttemptRecord {
  id: string;
  vocab_id: string;
  target_tw: string;
  transcribed_tw: string;
  stt_source: string;
  score: number; // 0-100 ASR text/Pinyin comparison estimate (NOT acoustic F0/tone scoring)
  radar_json: string | null;
  created_at: number;
}

export async function insertPronunciationAttemptWithDb(
  db: Pick<MigrationDbAdapter, 'runAsync'>,
  attempt: Omit<PronunciationAttemptRecord, 'id' | 'created_at'> & { created_at?: number },
  generateId: () => string
): Promise<PronunciationAttemptRecord> {
  const id = generateId();
  const created_at = attempt.created_at ?? Date.now();
  const score = Math.max(0, Math.min(100, Number(attempt.score) || 0));

  await db.runAsync(
    `INSERT INTO pronunciation_attempts (id, vocab_id, target_tw, transcribed_tw, stt_source, score, radar_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      attempt.vocab_id,
      attempt.target_tw,
      attempt.transcribed_tw,
      attempt.stt_source || 'unknown',
      score,
      attempt.radar_json ?? null,
      created_at,
    ]
  );

  return {
    id,
    vocab_id: attempt.vocab_id,
    target_tw: attempt.target_tw,
    transcribed_tw: attempt.transcribed_tw,
    stt_source: attempt.stt_source || 'unknown',
    score,
    radar_json: attempt.radar_json ?? null,
    created_at,
  };
}

export async function getPronunciationAttemptsWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  vocabId: string,
  limit: number = 15
): Promise<PronunciationAttemptRecord[]> {
  if (!vocabId) return [];
  return db.getAllAsync<PronunciationAttemptRecord>(
    `SELECT * FROM pronunciation_attempts
     WHERE vocab_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [vocabId, limit]
  );
}

export async function insertPronunciationAttempt(
  attempt: Omit<PronunciationAttemptRecord, 'id' | 'created_at'> & { created_at?: number }
): Promise<PronunciationAttemptRecord> {
  await initDatabase();
  const db = getDatabase();
  const { v4: uuidv4 } = require('uuid');
  return insertPronunciationAttemptWithDb(db, attempt, () => uuidv4());
}

export async function getPronunciationAttempts(
  vocabId: string,
  limit: number = 15
): Promise<PronunciationAttemptRecord[]> {
  if (!vocabId) return [];
  await initDatabase();
  const db = getDatabase();
  return getPronunciationAttemptsWithDb(db, vocabId, limit);
}
