/**
 * Deterministic normalization for vocabulary deduplication & lookup.
 * Uses NFKC Unicode normalization, lowercase, punctuation stripping, and whitespace collapsing.
 */
export function normalizeVocabularyKey(term: string): string {
  return String(term || '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?！？，。、「」『』（）]/g, '')
    .replace(/\s+/g, ' ');
}

export function normalizeTraditionalTw(tw: string): string {
  return String(tw || '').normalize('NFKC').trim();
}
