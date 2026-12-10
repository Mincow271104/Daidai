import { getDatabase, initDatabase } from './schema';
import { MigrationDbAdapter } from './migrations';
import { DUE_PREDICATE_SQL, getDueVocabularyCountWithDb } from './dueQueries';
import { VocabularyItem } from '../types';
import { getTopicLabel } from '../constants/topics';
import { t } from '../i18n';

export const MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION = 3;

export interface ActivityWindowStats {
  days: number;
  attemptCount: number;
  activeDays: number;
}

export interface TopicProgressItem {
  topic: string;
  vocabCount: number;
  dueCount: number;
  attempts: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPct: number | null;
}

export interface FrequentlyMissedWord {
  vocabId: string;
  twTraditional: string;
  pinyin: string;
  vi: string | null;
  topic: string;
  missedCount: number;
  lastMissedAt: number;
  fsrsLapses: number;
}

export interface AnalyticsRecommendation {
  kind: 'weakest_topic' | 'due_items' | 'insufficient_evidence' | 'all_caught_up';
  topic: string | null;
  reason: string;
  sampleAttempts: number;
  accuracyPct: number | null;
}

export interface AnalyticsDashboardData {
  scope: 'domain' | 'communication';
  totals: {
    total: number;
    due: number;
    notDue: number;
  };
  activity7d: ActivityWindowStats;
  activity30d: ActivityWindowStats;
  topicProgress: TopicProgressItem[];
  frequentlyMissed: FrequentlyMissedWord[];
  recommendation: AnalyticsRecommendation;
}

function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getLocalWindowStartMs(nowMs: number, days: number): number {
  const d = new Date(nowMs);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (days - 1));
  return d.getTime();
}

export async function getAnalyticsDashboardWithDb(
  db: Pick<MigrationDbAdapter, 'getFirstAsync' | 'getAllAsync'>,
  scope: 'domain' | 'communication',
  nowMs: number = Date.now()
): Promise<AnalyticsDashboardData> {
  const totalRow = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM vocabulary WHERE COALESCE(scope, 'domain') = ?`,
    [scope]
  );
  const total = totalRow?.cnt ?? 0;
  const due = await getDueVocabularyCountWithDb(db, scope, nowMs);
  const notDue = Math.max(0, total - due);

  const start30d = getLocalWindowStartMs(nowMs, 30);
  const start7d = getLocalWindowStartMs(nowMs, 7);

  const recentAttempts = await db.getAllAsync<{ completed_at: number }>(
    `SELECT q.completed_at
     FROM quest_history q
     INNER JOIN vocabulary v ON v.id = q.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
       AND q.completed_at >= ?
       AND q.completed_at <= ?
     ORDER BY q.completed_at DESC`,
    [scope, start30d, nowMs]
  );

  const days30 = new Set<string>();
  const days7 = new Set<string>();
  let count7 = 0;
  for (const row of recentAttempts) {
    const dayKey = toLocalDateKey(row.completed_at);
    days30.add(dayKey);
    if (row.completed_at >= start7d) {
      count7 += 1;
      days7.add(dayKey);
    }
  }

  const topicRows = await db.getAllAsync<{
    topic: string;
    vocab_count: number;
    due_count: number;
  }>(
    `SELECT
       COALESCE(NULLIF(TRIM(v.topic), ''), 'other') AS topic,
       COUNT(*) AS vocab_count,
       SUM(CASE WHEN ${DUE_PREDICATE_SQL} THEN 1 ELSE 0 END) AS due_count
     FROM vocabulary v
     LEFT JOIN fsrs_state f ON v.id = f.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
     GROUP BY COALESCE(NULLIF(TRIM(v.topic), ''), 'other')
     ORDER BY vocab_count DESC, topic ASC`,
    [nowMs, scope]
  );

  const topicAttemptRows = await db.getAllAsync<{
    topic: string;
    attempts: number;
    correct_count: number;
    incorrect_count: number;
  }>(
    `SELECT
       COALESCE(NULLIF(TRIM(v.topic), ''), 'other') AS topic,
       COUNT(*) AS attempts,
       SUM(CASE WHEN q.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
       SUM(CASE WHEN q.is_correct = 0 THEN 1 ELSE 0 END) AS incorrect_count
     FROM quest_history q
     INNER JOIN vocabulary v ON v.id = q.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
     GROUP BY COALESCE(NULLIF(TRIM(v.topic), ''), 'other')`,
    [scope]
  );

  const attemptMap = new Map(topicAttemptRows.map((r) => [r.topic, r]));
  const topicProgress: TopicProgressItem[] = topicRows.map((tr) => {
    const att = attemptMap.get(tr.topic);
    const attempts = att?.attempts ?? 0;
    const correctCount = att?.correct_count ?? 0;
    const incorrectCount = att?.incorrect_count ?? 0;
    const accuracyPct = attempts > 0 ? Math.round((correctCount / attempts) * 100) : null;
    return {
      topic: tr.topic,
      vocabCount: tr.vocab_count,
      dueCount: tr.due_count ?? 0,
      attempts,
      correctCount,
      incorrectCount,
      accuracyPct,
    };
  });

  const missedRows = await db.getAllAsync<{
    vocab_id: string;
    tw_traditional: string;
    pinyin: string;
    vi: string | null;
    topic: string;
    missed_count: number;
    last_missed_at: number;
    fsrs_lapses: number;
  }>(
    `SELECT
       v.id AS vocab_id,
       v.tw_traditional,
       v.pinyin,
       v.vi,
       COALESCE(NULLIF(TRIM(v.topic), ''), 'other') AS topic,
       COUNT(*) AS missed_count,
       MAX(q.completed_at) AS last_missed_at,
       COALESCE(f.lapses, 0) AS fsrs_lapses
     FROM quest_history q
     INNER JOIN vocabulary v ON v.id = q.vocab_id
     LEFT JOIN fsrs_state f ON v.id = f.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
       AND q.is_correct = 0
     GROUP BY v.id
     ORDER BY missed_count DESC, last_missed_at DESC, v.id ASC
     LIMIT 8`,
    [scope]
  );

  const frequentlyMissed: FrequentlyMissedWord[] = missedRows.map((r) => ({
    vocabId: r.vocab_id,
    twTraditional: r.tw_traditional,
    pinyin: r.pinyin,
    vi: r.vi ?? null,
    topic: r.topic,
    missedCount: r.missed_count,
    lastMissedAt: r.last_missed_at,
    fsrsLapses: r.fsrs_lapses,
  }));

  // Deterministic rule-based recommendation
  const eligibleWeakTopics = topicProgress
    .filter((t) => t.attempts >= MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION && t.incorrectCount > 0)
    .sort((a, b) => {
      const errA = a.incorrectCount / a.attempts;
      const errB = b.incorrectCount / b.attempts;
      if (errB !== errA) return errB - errA;
      if (b.attempts !== a.attempts) return b.attempts - a.attempts;
      return a.topic.localeCompare(b.topic);
    });

  let recommendation: AnalyticsRecommendation;
  if (eligibleWeakTopics.length > 0) {
    const weakest = eligibleWeakTopics[0];
    recommendation = {
      kind: 'weakest_topic',
      topic: weakest.topic,
      reason: t('services.analyticsWeakestReason', {
        topic: getTopicLabel(weakest.topic),
        accuracy: weakest.accuracyPct ?? 0,
        incorrect: weakest.incorrectCount,
        attempts: weakest.attempts,
      }),
      sampleAttempts: weakest.attempts,
      accuracyPct: weakest.accuracyPct,
    };
  } else if (due > 0) {
    const topDueTopic = topicProgress.find((t) => t.dueCount > 0)?.topic ?? null;
    recommendation = {
      kind: 'due_items',
      topic: topDueTopic,
      reason: t('services.analyticsDueReason', {
        minAttempts: MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION,
        due,
      }),
      sampleAttempts: recentAttempts.length,
      accuracyPct: null,
    };
  } else if (total > 0) {
    recommendation = {
      kind: 'insufficient_evidence',
      topic: null,
      reason: t('services.analyticsInsufficientReason', {
        minAttempts: MIN_TOPIC_ATTEMPTS_FOR_RECOMMENDATION,
      }),
      sampleAttempts: recentAttempts.length,
      accuracyPct: null,
    };
  } else {
    recommendation = {
      kind: 'all_caught_up',
      topic: null,
      reason: t('services.analyticsEmptyScope'),
      sampleAttempts: 0,
      accuracyPct: null,
    };
  }

  return {
    scope,
    totals: { total, due, notDue },
    activity7d: { days: 7, attemptCount: count7, activeDays: days7.size },
    activity30d: { days: 30, attemptCount: recentAttempts.length, activeDays: days30.size },
    topicProgress,
    frequentlyMissed,
    recommendation,
  };
}

export async function getAnalyticsDashboard(
  scope: 'domain' | 'communication'
): Promise<AnalyticsDashboardData> {
  await initDatabase();
  const db = getDatabase();
  return getAnalyticsDashboardWithDb(db, scope);
}

export async function getTopicVocabularyForPracticeWithDb(
  db: Pick<MigrationDbAdapter, 'getAllAsync'>,
  topic: string,
  scope: 'domain' | 'communication',
  limit: number = 5,
  includeOldIfNoDue: boolean = false,
  nowMs: number = Date.now()
): Promise<{ items: VocabularyItem[]; isOldReviewFallback: boolean }> {
  const dueRows = await db.getAllAsync<any>(
    `SELECT v.*, 'review' AS status
     FROM vocabulary v
     LEFT JOIN fsrs_state f ON v.id = f.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
       AND COALESCE(NULLIF(TRIM(v.topic), ''), 'other') = ?
       AND ${DUE_PREDICATE_SQL}
     ORDER BY COALESCE(f.next_review, 0) ASC
     LIMIT ?`,
    [scope, topic, nowMs, limit]
  );

  const mapRows = (rows: any[]): VocabularyItem[] =>
    rows.map((r) => {
      let chunks: string[] | undefined;
      try {
        if (r.chunks) chunks = JSON.parse(r.chunks);
      } catch {}
      return { ...r, chunks };
    });

  if (dueRows.length > 0 || !includeOldIfNoDue) {
    return { items: mapRows(dueRows), isOldReviewFallback: false };
  }

  const oldRows = await db.getAllAsync<any>(
    `SELECT v.*, 'not_due' AS status
     FROM vocabulary v
     LEFT JOIN fsrs_state f ON v.id = f.vocab_id
     WHERE COALESCE(v.scope, 'domain') = ?
       AND COALESCE(NULLIF(TRIM(v.topic), ''), 'other') = ?
     ORDER BY COALESCE(f.last_review, 0) ASC
     LIMIT ?`,
    [scope, topic, limit]
  );
  return { items: mapRows(oldRows), isOldReviewFallback: oldRows.length > 0 };
}

export async function getTopicVocabularyForPractice(
  topic: string,
  scope: 'domain' | 'communication',
  limit: number = 5,
  includeOldIfNoDue: boolean = false
): Promise<{ items: VocabularyItem[]; isOldReviewFallback: boolean }> {
  await initDatabase();
  const db = getDatabase();
  return getTopicVocabularyForPracticeWithDb(db, topic, scope, limit, includeOldIfNoDue);
}
