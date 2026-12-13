import { AIQuest, VocabularyItem } from '../types';
import { AppLanguage } from '../i18n/types';
import { resolveAppLanguage } from '../i18n/locale';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { translate } from '../i18n';

const VIETNAMESE_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const COMBINING_DIACRITIC_RE = /[\u0300-\u036f]/;
const CJK_CHAR_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u3100-\u312f\uf900-\ufaff]/;
const TRUSTED_ENGLISH_ORIGINAL_TERM_SOURCES = new Set(['suggestion', 'dialogue']);

/**
 * Normalize Latin strings across Unicode composition (NFD), combining tone/vowel
 * marks, Vietnamese đ/Đ, case, punctuation, and whitespace for conservative comparison.
 */
export function normalizeLatinForComparison(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Determine whether a vocabulary row's original_term is genuinely usable as an English prompt
 * rather than being accented/unaccented Vietnamese, Traditional Chinese, Pinyin, or `.vi` copy.
 */
export function isUsableEnglishPrompt(
  vocab: Pick<VocabularyItem, 'original_term' | 'tw_traditional' | 'tw_term' | 'vi'> &
    Partial<Pick<VocabularyItem, 'pinyin'>>
): boolean {
  const rawOrig = (vocab.original_term || '').trim();
  if (!rawOrig) return false;
  if (/^\(offline\)/i.test(rawOrig)) return false;

  const origNfc = rawOrig.normalize('NFC');
  if (VIETNAMESE_DIACRITIC_RE.test(origNfc) || COMBINING_DIACRITIC_RE.test(origNfc)) {
    return false;
  }
  if (CJK_CHAR_RE.test(origNfc)) return false;

  const tw = (vocab.tw_traditional || vocab.tw_term || '').trim();
  if (tw && origNfc.toLowerCase() === tw.toLowerCase()) return false;

  const normOrig = normalizeLatinForComparison(origNfc);
  if (!normOrig || !/[A-Za-z]/.test(origNfc)) return false;

  const pinyin = (vocab.pinyin || '').trim();
  if (pinyin) {
    const normPinyin = normalizeLatinForComparison(pinyin);
    if (normPinyin && normOrig === normPinyin) return false;
  }

  const vi = (vocab.vi || '').trim();
  if (vi) {
    if (origNfc.toLowerCase() === vi.toLowerCase()) return false;
    const normVi = normalizeLatinForComparison(vi);
    if (normVi && normOrig === normVi) return false;

    const viClauses = vi.split(/[/;|•]+/);
    for (const clause of viClauses) {
      const trimmedClause = clause.trim();
      if (!trimmedClause) continue;
      const clauseNfc = trimmedClause.normalize('NFC');
      if (VIETNAMESE_DIACRITIC_RE.test(clauseNfc) || COMBINING_DIACRITIC_RE.test(clauseNfc)) {
        const normClause = normalizeLatinForComparison(clauseNfc);
        if (normClause && normOrig === normClause) return false;
      }
    }
  }

  return true;
}

/**
 * Return a persisted local English gloss ONLY when the v3 schema/source contract
 * guarantees `original_term` stores an English translation (`suggestion`, `dialogue`,
 * or `voice`/`paste` sentences) AND it passes conservative non-Vietnamese/CJK/Pinyin checks.
 */
export function getTrustedLocalEnglishGloss(
  vocab: Pick<VocabularyItem, 'original_term' | 'tw_traditional' | 'tw_term' | 'vi'> &
    Partial<Pick<VocabularyItem, 'pinyin' | 'source' | 'kind'>>
): string {
  const source = (vocab.source || '').trim().toLowerCase();
  const kind = (vocab.kind || '').trim().toLowerCase();
  const hasTrustedContract =
    TRUSTED_ENGLISH_ORIGINAL_TERM_SOURCES.has(source) ||
    ((source === 'voice' || source === 'paste') && kind === 'sentence');
  if (!hasTrustedContract) return '';
  if (!isUsableEnglishPrompt(vocab)) return '';
  return (vocab.original_term || '').trim();
}

export interface DistractorItem {
  tw: string;
  pinyin?: string;
  vi?: string;
  category?: string;
  source?: string;
}

export interface DistractorCachePayload {
  version: 1;
  items: DistractorItem[];
}

const CATEGORY_FALLBACK_DISTRACTORS: Record<string, DistractorItem[]> = {
  it: [
    { tw: '伺服器', pinyin: 'sì fú qì', vi: 'Máy chủ', category: 'it', source: 'category_fallback' },
    { tw: '資料庫', pinyin: 'zī liào kù', vi: 'Cơ sở dữ liệu', category: 'it', source: 'category_fallback' },
    { tw: '程式碼', pinyin: 'chéng shì mǎ', vi: 'Mã nguồn', category: 'it', source: 'category_fallback' },
    { tw: '除錯', pinyin: 'chú cuò', vi: 'Gỡ lỗi', category: 'it', source: 'category_fallback' },
  ],
  medical: [
    { tw: '掛號', pinyin: 'guà hào', vi: 'Đăng ký khám', category: 'medical', source: 'category_fallback' },
    { tw: '處方箋', pinyin: 'chǔ fāng jiān', vi: 'Đơn thuốc', category: 'medical', source: 'category_fallback' },
    { tw: '健保卡', pinyin: 'jiàn bǎo kǎ', vi: 'Thẻ bảo hiểm y tế', category: 'medical', source: 'category_fallback' },
    { tw: '診所', pinyin: 'zhěn suǒ', vi: 'Phòng khám', category: 'medical', source: 'category_fallback' },
  ],
  manufacturing: [
    { tw: '品管', pinyin: 'pǐn guǎn', vi: 'Kiểm soát chất lượng', category: 'manufacturing', source: 'category_fallback' },
    { tw: '產線', pinyin: 'chǎn xiàn', vi: 'Dây chuyền sản xuất', category: 'manufacturing', source: 'category_fallback' },
    { tw: '良率', pinyin: 'liáng lǜ', vi: 'Tỷ lệ đạt chuẩn', category: 'manufacturing', source: 'category_fallback' },
    { tw: '模具', pinyin: 'mó jù', vi: 'Khuôn mẫu', category: 'manufacturing', source: 'category_fallback' },
  ],
  business: [
    { tw: '報價單', pinyin: 'bào jià dān', vi: 'Bảng báo giá', category: 'business', source: 'category_fallback' },
    { tw: '合約', pinyin: 'hé yuē', vi: 'Hợp đồng', category: 'business', source: 'category_fallback' },
    { tw: '會議記錄', pinyin: 'huì yì jì lù', vi: 'Biên bản họp', category: 'business', source: 'category_fallback' },
    { tw: '截止日期', pinyin: 'jié zhǐ rì qī', vi: 'Hạn chót', category: 'business', source: 'category_fallback' },
  ],
  hospitality: [
    { tw: '訂房', pinyin: 'dìng fáng', vi: 'Đặt phòng', category: 'hospitality', source: 'category_fallback' },
    { tw: '退房', pinyin: 'tuì fáng', vi: 'Trả phòng', category: 'hospitality', source: 'category_fallback' },
    { tw: '櫃檯', pinyin: 'guì tái', vi: 'Quầy lễ tân', category: 'hospitality', source: 'category_fallback' },
    { tw: '收據', pinyin: 'shōu jù', vi: 'Biên lai', category: 'hospitality', source: 'category_fallback' },
  ],
  daily: [
    { tw: '捷運站', pinyin: 'jié yùn zhàn', vi: 'Trạm tàu điện', category: 'daily', source: 'category_fallback' },
    { tw: '便利商店', pinyin: 'biàn lì shāng diàn', vi: 'Cửa hàng tiện lợi', category: 'daily', source: 'category_fallback' },
    { tw: '統一發票', pinyin: 'tǒng yī fā piào', vi: 'Hóa đơn thống nhất', category: 'daily', source: 'category_fallback' },
    { tw: '行動電源', pinyin: 'xíng dòng diàn yuán', vi: 'Sạc dự phòng', category: 'daily', source: 'category_fallback' },
  ],
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Conservative, explicitly approved category-equivalence groups for offline distractor lookup.
 * Default rule: exact normalized category match only.
 * Note: 'other', specialized domains (it/medical/manufacturing/business/hospitality), and unknown/custom
 * categories are NEVER included here and must match strictly on exact normalized category.
 */
export const CATEGORY_EQUIVALENCE_GROUPS: Record<string, string[]> = {
  daily: ['general', 'communication'],
  general: ['daily', 'communication'],
  communication: ['daily', 'general'],
};

function normalizeCategoryKey(category: string | undefined): string {
  return (category || '').trim().toLowerCase();
}

function isCategoryCompatible(itemCategory: string | undefined, targetCategory: string): boolean {
  const cat = normalizeCategoryKey(itemCategory);
  const target = normalizeCategoryKey(targetCategory);
  if (!cat || !target) return false;
  if (cat === target) return true;
  const equiv = CATEGORY_EQUIVALENCE_GROUPS[target];
  return Array.isArray(equiv) && equiv.includes(cat);
}

/**
 * Validate and parse stored distractors_json without fabricating missing fields.
 * When expectedCategory is supplied, strictly rejects entries with missing, empty, invalid,
 * or incompatible category, as well as answer-equal, duplicate, and malformed records.
 */
export function validateDistractorCache(
  rawJson: string | null | undefined,
  answerTw: string,
  expectedCategory?: string
): DistractorItem[] {
  if (!rawJson || typeof rawJson !== 'string') return [];
  try {
    const parsed = JSON.parse(rawJson);
    const list: any[] = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.items)
        ? parsed.items
        : [];

    const expectedNorm = normalizeCategoryKey(expectedCategory);
    const seen = new Set<string>([answerTw.trim()]);
    const valid: DistractorItem[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof item.tw !== 'string') continue;
      const tw = item.tw.trim();
      if (!tw || seen.has(tw)) continue;

      const itemCat = typeof item.category === 'string' ? item.category.trim() : '';
      if (expectedNorm) {
        if (!itemCat || !isCategoryCompatible(itemCat, expectedNorm)) {
          continue;
        }
      }

      seen.add(tw);
      valid.push({
        tw,
        pinyin: typeof item.pinyin === 'string' && item.pinyin.trim() ? item.pinyin.trim() : undefined,
        vi: typeof item.vi === 'string' && item.vi.trim() ? item.vi.trim() : undefined,
        category: itemCat || undefined,
        source: typeof item.source === 'string' ? item.source : 'cache',
      });
    }
    return valid;
  } catch {
    return [];
  }
}

export function serializeDistractorCache(items: DistractorItem[]): string {
  const payload: DistractorCachePayload = {
    version: 1,
    items,
  };
  return JSON.stringify(payload);
}

/**
 * Guarantee meaningful chunk reordering:
 * - Returns valid: false if < 2 chunks or all chunks are identical.
 * - For 2 distinct chunks, always swaps them so shuffled !== original.
 * - For >= 3 chunks, guarantees shuffled.join('') !== answerChunks.join('').
 */
export function shuffleReorderChunks(answerChunks: string[]): {
  shuffled: string[];
  valid: boolean;
} {
  const clean = answerChunks.map((c) => c.trim()).filter(Boolean);
  if (clean.length < 2) {
    return { shuffled: [], valid: false };
  }
  if (new Set(clean).size < 2) {
    return { shuffled: [], valid: false };
  }
  if (clean.length === 2) {
    return { shuffled: [clean[1], clean[0]], valid: true };
  }

  const originalJoined = clean.join('');
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = shuffleArray(clean);
    if (candidate.join('') !== originalJoined) {
      return { shuffled: candidate, valid: true };
    }
  }
  // Deterministic rotation fallback
  return { shuffled: [...clean.slice(1), clean[0]], valid: true };
}

export function buildSelfCheckQuest(
  vocab: VocabularyItem,
  lang: AppLanguage = getRuntimeAppLanguage()
): AIQuest {
  const effLang = resolveAppLanguage(lang);
  const targetTw = (vocab.natural_tw || vocab.tw_traditional || vocab.tw_term).trim();
  const targetPinyin = (vocab.natural_pinyin || vocab.pinyin || '').trim();
  const targetVi = (vocab.vi || vocab.original_term || '').trim();
  const usableEn = isUsableEnglishPrompt(vocab) ? vocab.original_term.trim() : '';

  if (effLang === 'en') {
    return {
      kind: 'self_check',
      question: targetTw,
      prompt_text: usableEn || undefined,
      target_sentence: targetTw,
      prompt_pinyin: targetPinyin || undefined,
      options: [targetTw],
      options_vi: targetVi ? [targetVi] : undefined,
      options_pinyin: targetPinyin ? [targetPinyin] : undefined,
      correct_index: 0,
      audio_text: targetTw,
    };
  }

  return {
    kind: 'self_check',
    question: targetTw,
    prompt_text: targetVi || vocab.context_sentence || targetTw,
    target_sentence: targetTw,
    prompt_pinyin: targetPinyin || undefined,
    options: [targetTw],
    options_vi: targetVi ? [targetVi] : undefined,
    options_pinyin: targetPinyin ? [targetPinyin] : undefined,
    correct_index: 0,
    audio_text: targetTw,
  };
}

function collectLocalDistractors(
  vocab: VocabularyItem,
  poolVocabs: VocabularyItem[],
  fallbackCategory: string
): DistractorItem[] {
  const targetCat = (vocab.category || fallbackCategory || 'general').toLowerCase();
  const answerTw = (vocab.tw_traditional || vocab.tw_term).trim();
  const cached = validateDistractorCache(vocab.distractors_json, answerTw, targetCat);
  const seenTw = new Set<string>([answerTw, ...cached.map((c) => c.tw)]);
  const assembled = [...cached];

  // 2. Same category (or explicitly approved equivalent category) from local saved vocabulary
  // Never match merely because two unrelated categories share scope === 'domain'.
  const sameCategory = poolVocabs.filter((p) => {
    const pTw = (p.tw_traditional || p.tw_term).trim();
    if (!pTw || seenTw.has(pTw)) return false;
    return isCategoryCompatible(p.category, targetCat);
  });

  for (const item of sameCategory) {
    const tw = (item.tw_traditional || item.tw_term).trim();
    if (seenTw.has(tw)) continue;
    seenTw.add(tw);
    assembled.push({
      tw,
      pinyin: item.pinyin || undefined,
      vi: item.vi || item.original_term || undefined,
      category: item.category,
      source: 'local_vocab',
    });
    if (assembled.length >= 3) break;
  }

  // 3. Category-matched local fallback pool (never cross-contaminate into unrelated or custom categories)
  if (assembled.length < 3 && CATEGORY_FALLBACK_DISTRACTORS[targetCat]) {
    for (const fb of CATEGORY_FALLBACK_DISTRACTORS[targetCat]) {
      if (seenTw.has(fb.tw)) continue;
      seenTw.add(fb.tw);
      assembled.push(fb);
      if (assembled.length >= 3) break;
    }
  }

  return assembled.slice(0, 3);
}

/**
 * Offline-first domain quest builder (zero Gemini API calls).
 */
export async function buildOfflineDomainQuests(
  vocabs: VocabularyItem[],
  poolVocabs: VocabularyItem[],
  field: string,
  persistDistractorsFn?: (vocabId: string, distractorsJson: string) => Promise<void>,
  lang: AppLanguage = getRuntimeAppLanguage()
): Promise<AIQuest[]> {
  const effLang = resolveAppLanguage(lang);
  const results: AIQuest[] = [];

  for (let idx = 0; idx < vocabs.length; idx++) {
    const vocab = vocabs[idx];
    const answerTw = (vocab.tw_traditional || vocab.tw_term).trim();
    const answerVi = (vocab.vi || vocab.original_term || '').trim();
    const usableEn = isUsableEnglishPrompt(vocab) ? vocab.original_term.trim() : '';
    const targetCat = normalizeCategoryKey(vocab.category || field || 'general');
    const hadValidCache = validateDistractorCache(vocab.distractors_json, answerTw, targetCat).length >= 2;
    const distractors = collectLocalDistractors(vocab, poolVocabs, field);
    const persistable = distractors.filter((d) => typeof d.category === 'string' && d.category.trim().length > 0);

    if (!hadValidCache && persistable.length >= 2 && persistDistractorsFn) {
      await persistDistractorsFn(vocab.id, serializeDistractorCache(persistable)).catch(() => {});
    }

    if (distractors.length < 2) {
      results.push(buildSelfCheckQuest(vocab, effLang));
      continue;
    }

    if (effLang === 'en') {
      const optionObjs = shuffleArray([
        { text: answerTw, pinyin: vocab.pinyin || '', vi: answerVi, isAnswer: true },
        ...distractors.slice(0, 3).map((d) => ({
          text: d.tw,
          pinyin: d.pinyin || '',
          vi: d.vi || '',
          isAnswer: false,
        })),
      ]);
      const useListen = !usableEn || idx % 2 === 1;
      if (useListen) {
        results.push({
          kind: 'listen_to_tw',
          question: translate('en', 'quiz.listenToTwQuestion'),
          prompt_text: usableEn || answerTw,
          prompt_pinyin: vocab.pinyin || undefined,
          options: optionObjs.map((o) => o.text),
          options_pinyin: optionObjs.map((o) => o.pinyin),
          options_vi: optionObjs.map((o) => o.vi),
          correct_index: optionObjs.findIndex((o) => o.isAnswer),
          audio_text: answerTw,
        });
      } else {
        results.push({
          kind: 'en_to_tw',
          question: translate('en', 'quiz.enToTwQuestion', { term: usableEn }),
          prompt_text: usableEn,
          options: optionObjs.map((o) => o.text),
          options_pinyin: optionObjs.map((o) => o.pinyin),
          options_vi: optionObjs.map((o) => o.vi),
          correct_index: optionObjs.findIndex((o) => o.isAnswer),
          audio_text: answerTw,
        });
      }
      continue;
    }

    const useViOptions = Boolean(answerVi) && distractors.every((d) => Boolean(d.vi));
    if (useViOptions) {
      const optionObjs = shuffleArray([
        { text: answerVi, pinyin: vocab.pinyin || '', vi: answerVi, isAnswer: true },
        ...distractors.slice(0, 3).map((d) => ({
          text: d.vi!,
          pinyin: d.pinyin || '',
          vi: d.vi!,
          isAnswer: false,
        })),
      ]);
      results.push({
        kind: 'tw_to_vi',
        question: translate('vi', 'quiz.twToViQuestion', { tw: answerTw }),
        prompt_text: answerTw,
        prompt_pinyin: vocab.pinyin || undefined,
        options: optionObjs.map((o) => o.text),
        options_pinyin: optionObjs.map((o) => o.pinyin),
        options_vi: optionObjs.map((o) => o.vi),
        correct_index: optionObjs.findIndex((o) => o.isAnswer),
        audio_text: answerTw,
      });
    } else {
      const optionObjs = shuffleArray([
        { text: answerTw, pinyin: vocab.pinyin || '', vi: answerVi, isAnswer: true },
        ...distractors.slice(0, 3).map((d) => ({
          text: d.tw,
          pinyin: d.pinyin || '',
          vi: d.vi || '',
          isAnswer: false,
        })),
      ]);
      results.push({
        kind: 'en_to_tw',
        question: answerVi || vocab.original_term,
        prompt_text: answerVi || vocab.original_term,
        options: optionObjs.map((o) => o.text),
        options_pinyin: optionObjs.map((o) => o.pinyin),
        options_vi: optionObjs.map((o) => o.vi),
        correct_index: optionObjs.findIndex((o) => o.isAnswer),
        audio_text: answerTw,
      });
    }
  }

  return results;
}

/**
 * Offline-first communication quest builder (zero Gemini API calls).
 */
export async function buildOfflineCommunicationQuests(
  vocabs: VocabularyItem[],
  poolVocabs: VocabularyItem[],
  lang: AppLanguage = getRuntimeAppLanguage()
): Promise<AIQuest[]> {
  const effLang = resolveAppLanguage(lang);
  const results: AIQuest[] = [];

  for (const vocab of vocabs) {
    const answerTw = (vocab.natural_tw || vocab.tw_traditional || vocab.tw_term).trim();
    const answerPinyin = (vocab.natural_pinyin || vocab.pinyin || '').trim();
    const answerVi = (vocab.vi || vocab.original_term || '').trim();
    const usableEn = isUsableEnglishPrompt(vocab) ? vocab.original_term.trim() : '';

    if (vocab.chunks && vocab.chunks.length >= 2) {
      const reordered = shuffleReorderChunks(vocab.chunks);
      if (reordered.valid) {
        if (effLang === 'en') {
          results.push({
            kind: 'reorder',
            question: translate('en', 'quiz.reorderQuestion'),
            prompt_text: usableEn || translate('en', 'quiz.reorderHintNoEn'),
            target_sentence: answerTw,
            prompt_pinyin: answerPinyin || undefined,
            chunks_shuffled: reordered.shuffled,
            answer_chunks: vocab.chunks.map((c) => c.trim()).filter(Boolean),
            options: [answerTw],
            correct_index: 0,
            audio_text: answerTw,
          });
        } else {
          results.push({
            kind: 'reorder',
            question: answerVi || vocab.context_sentence || answerTw,
            prompt_text: answerVi || vocab.context_sentence || answerTw,
            target_sentence: answerTw,
            prompt_pinyin: answerPinyin || undefined,
            chunks_shuffled: reordered.shuffled,
            answer_chunks: vocab.chunks.map((c) => c.trim()).filter(Boolean),
            options: [answerTw],
            correct_index: 0,
            audio_text: answerTw,
          });
        }
        continue;
      }
    }

    const distractors = collectLocalDistractors(vocab, poolVocabs, vocab.topic || 'daily');
    if (effLang === 'en') {
      if (distractors.length < 2) {
        results.push(buildSelfCheckQuest(vocab, 'en'));
        continue;
      }
      const optionObjs = shuffleArray([
        { text: answerTw, pinyin: answerPinyin, vi: answerVi, isAnswer: true },
        ...distractors.slice(0, 3).map((d) => ({
          text: d.tw,
          pinyin: d.pinyin || '',
          vi: d.vi || '',
          isAnswer: false,
        })),
      ]);
      results.push({
        kind: 'listen_to_tw',
        question: translate('en', 'quiz.listenToTwQuestion'),
        prompt_text: usableEn || answerTw,
        prompt_pinyin: answerPinyin || undefined,
        options: optionObjs.map((o) => o.text),
        options_pinyin: optionObjs.map((o) => o.pinyin),
        options_vi: optionObjs.map((o) => o.vi),
        correct_index: optionObjs.findIndex((o) => o.isAnswer),
        audio_text: answerTw,
      });
      continue;
    }

    if (distractors.length < 2 || !answerVi || !distractors.every((d) => Boolean(d.vi))) {
      results.push(buildSelfCheckQuest(vocab, 'vi'));
      continue;
    }

    const optionObjs = shuffleArray([
      { text: answerVi, pinyin: answerPinyin, vi: answerVi, isAnswer: true },
      ...distractors.slice(0, 3).map((d) => ({
        text: d.vi!,
        pinyin: d.pinyin || '',
        vi: d.vi!,
        isAnswer: false,
      })),
    ]);

    results.push({
      kind: 'tw_to_vi',
      question: answerTw,
      prompt_text: answerTw,
      prompt_pinyin: answerPinyin || undefined,
      options: optionObjs.map((o) => o.text),
      options_pinyin: optionObjs.map((o) => o.pinyin),
      options_vi: optionObjs.map((o) => o.vi),
      correct_index: optionObjs.findIndex((o) => o.isAnswer),
      audio_text: answerTw,
    });
  }

  return results;
}

/**
 * Shared offline-first review orchestration helper used by QuestScreen.
 * Invokes zero Gemini requests.
 */
export async function buildOfflineReviewSessionQuests(
  scope: 'communication' | 'domain',
  vocabs: VocabularyItem[],
  poolVocabs: VocabularyItem[],
  field: string,
  persistDistractorsFn?: (vocabId: string, distractorsJson: string) => Promise<void>,
  lang: AppLanguage = getRuntimeAppLanguage()
): Promise<AIQuest[]> {
  const effLang = resolveAppLanguage(lang);
  if (scope === 'communication') {
    return buildOfflineCommunicationQuests(vocabs, poolVocabs, effLang);
  }
  return buildOfflineDomainQuests(vocabs, poolVocabs, field, persistDistractorsFn, effLang);
}
