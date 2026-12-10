import { AiChatFeedback, PhraseCorrection } from '../types';
import { normalizeSearchText } from '../utils/similarity';

function extractKeywords(text: string): Set<string> {
  const norm = normalizeSearchText(text || '');
  return new Set(norm.split(/\s+/).filter((w) => w.length >= 2));
}

function extractCjkBigrams(text: string): Set<string> {
  const chars = (text || '').replace(/[^\u4e00-\u9fff]/g, '');
  const set = new Set<string>();
  for (let i = 0; i < chars.length; i++) {
    set.add(chars[i]);
    if (i + 1 < chars.length) {
      set.add(chars.slice(i, i + 2));
    }
  }
  return set;
}

function computeOverlapScore(query: string, candidateText: string): number {
  const qWords = extractKeywords(query);
  const cWords = extractKeywords(candidateText);
  let wordHits = 0;
  for (const w of qWords) {
    if (cWords.has(w)) wordHits += 1;
  }

  const qCjk = extractCjkBigrams(query);
  const cCjk = extractCjkBigrams(candidateText);
  let cjkScore = 0;
  for (const tok of qCjk) {
    if (cCjk.has(tok)) {
      cjkScore += tok.length === 2 ? 3 : 1;
    }
  }

  return wordHits * 2 + cjkScore;
}

/**
 * Rank phrase_corrections by query relevance + field_key match.
 * Excludes unrelated field-specific corrections and returns [] when no meaningful overlap exists.
 */
export function rankPhraseCorrections(
  query: string,
  candidates: PhraseCorrection[],
  fieldKey?: string,
  limit: number = 3
): PhraseCorrection[] {
  const trimmedQuery = (query || '').trim();
  if (!trimmedQuery || !Array.isArray(candidates) || candidates.length === 0) return [];

  const scored: Array<{ item: PhraseCorrection; score: number }> = [];
  for (const item of candidates) {
    if (fieldKey && item.field_key && item.field_key !== fieldKey) {
      continue;
    }
    const text = `${item.original_phrase} ${item.native_sample} ${item.reason || ''}`;
    const overlap = computeOverlapScore(trimmedQuery, text);
    if (overlap <= 0) continue;

    const fieldBoost = fieldKey && item.field_key === fieldKey ? 2 : 0;
    scored.push({ item, score: overlap + fieldBoost });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.item.created_at !== a.item.created_at) return b.item.created_at - a.item.created_at;
    return a.item.id.localeCompare(b.item.id);
  });

  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Rank ai_chat_feedback entries by relevance to the current query.
 * Returns [] when no meaningful overlap exists.
 */
export function rankAiChatFeedbacks(
  query: string,
  candidates: AiChatFeedback[],
  limit: number = 4
): AiChatFeedback[] {
  const trimmedQuery = (query || '').trim();
  if (!trimmedQuery || !Array.isArray(candidates) || candidates.length === 0) return [];

  const scored: Array<{ item: AiChatFeedback; score: number }> = [];
  for (const item of candidates) {
    const text = `${item.original_query} ${item.user_correction} ${item.bot_response} ${item.reason || ''}`;
    const overlap = computeOverlapScore(trimmedQuery, text);
    if (overlap <= 0) continue;
    scored.push({ item, score: overlap });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.item.created_at !== a.item.created_at) return b.item.created_at - a.item.created_at;
    return a.item.id.localeCompare(b.item.id);
  });

  return scored.slice(0, limit).map((s) => s.item);
}
