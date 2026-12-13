/**
 * Taiwan Mandarin (Traditional Chinese) AI Guardrails.
 * - Preserves Taiwan Traditional Chinese, Taiwanese vocabulary, and English code-switching (LINE Pay, Slack, API, etc.).
 * - Applies only unambiguous Simplified-to-Traditional character normalization automatically.
 * - Flags Mainland lexical usage and Pinyin alignment as soft warnings without fabricating Pinyin.
 */

const SIMPLIFIED_ONLY_PATTERN =
  /[这们为么个说话请谢发电脑网页软件车门开关问题时间会对错没还经过进行业务系统数据库确认议资测试]/;

const UNAMBIGUOUS_S2T_MAP: Record<string, string> = {
  这: '這',
  们: '們',
  为: '為',
  么: '麼',
  个: '個',
  说: '說',
  话: '話',
  请: '請',
  谢: '謝',
  确: '確',
  认: '認',
  脑: '腦',
  网: '網',
  页: '頁',
  软: '軟',
  车: '車',
  门: '門',
  开: '開',
  关: '關',
  问: '問',
  题: '題',
  时: '時',
  间: '間',
  会: '會',
  议: '議',
  资: '資',
  来: '來',
  对: '對',
  错: '錯',
  没: '沒',
  还: '還',
  经: '經',
  过: '過',
  进: '進',
  行: '行',
  业: '業',
  务: '務',
  系: '系',
  统: '統',
  数: '數',
  据: '據',
  库: '庫',
  电: '電',
  测: '測',
  试: '試',
};

const MAINLAND_LEXICAL_WARNINGS: Array<{ pattern: RegExp; warning: string }> = [
  { pattern: /軟件/, warning: 'mainland_lexical_ruanjian_prefer_ruanti' },
  { pattern: /充電寶/, warning: 'mainland_lexical_chongdianbao_prefer_xingdongdianyuan' },
  { pattern: /優盤/, warning: 'mainland_lexical_youpan_prefer_suishendie' },
  { pattern: /公交車|公交/, warning: 'mainland_lexical_gongjiao_prefer_gongche' },
  { pattern: /打車/, warning: 'mainland_lexical_dache_prefer_dajichengche' },
  { pattern: /視頻/, warning: 'mainland_lexical_shipin_prefer_yingpian' },
  { pattern: /信息/, warning: 'mainland_lexical_xinxi_prefer_xunxi' },
  { pattern: /銀行卡/, warning: 'mainland_lexical_yinhangka_prefer_jinrongka_or_tikuanka' },
];

export interface GuardrailValidationResult {
  valid: boolean;
  warnings: string[];
}

export function containsSimplifiedChinese(text: string): boolean {
  if (!text) return false;
  return SIMPLIFIED_ONLY_PATTERN.test(text);
}

export function containsChineseCharacters(text: string): boolean {
  if (!text) return false;
  return /[\u4e00-\u9fff]/.test(text);
}

/**
 * Safely normalize unambiguous Simplified-only characters to Traditional Chinese
 * while leaving ASCII/English code-switching (LINE Pay, Slack, API) untouched.
 */
export function normalizeSafeTraditionalCjk(text: string): string {
  if (!text) return '';
  let out = '';
  for (const ch of text) {
    out += UNAMBIGUOUS_S2T_MAP[ch] ?? ch;
  }
  return out;
}

export function detectMainlandLexicalWarnings(text: string): string[] {
  if (!text) return [];
  const warnings: string[] = [];
  for (const rule of MAINLAND_LEXICAL_WARNINGS) {
    if (rule.pattern.test(text)) {
      warnings.push(rule.warning);
    }
  }
  return warnings;
}

export function checkPinyinAlignmentHeuristic(tw: string, pinyin: string): string[] {
  const warnings: string[] = [];
  const hanziMatches = tw.match(/[\u4e00-\u9fff]/g) || [];
  if (hanziMatches.length > 0 && !pinyin.trim()) {
    warnings.push('missing_pinyin_for_chinese_output');
    return warnings;
  }
  if (hanziMatches.length >= 3 && pinyin.trim()) {
    const syllables = pinyin.trim().split(/\s+/).filter(Boolean);
    // Soft heuristic only (allows erhua, numerals, code-switching)
    if (syllables.length < Math.floor(hanziMatches.length * 0.4)) {
      warnings.push('pinyin_syllable_count_heuristic_mismatch');
    }
  }
  return warnings;
}

/**
 * Segment text using Intl.Segmenter when available, with deterministic CJK/ASCII fallback.
 */
export function segmentChunks(text: string): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  const Seg = (Intl as any)?.Segmenter;
  if (typeof Seg === 'function') {
    const segmenter = new Seg('zh-TW', { granularity: 'word' });
    const segments: string[] = [];
    for (const part of segmenter.segment(cleaned)) {
      const s = String(part.segment || '').trim();
      if (s && !/^[，。！？、,.!?\s]+$/.test(s)) {
        segments.push(s);
      }
    }
    if (segments.length > 0) return segments;
  }

  // Deterministic fallback when Intl.Segmenter is unavailable
  const tokens = cleaned.match(/[A-Za-z0-9_.-]+|[\u4e00-\u9fff]{1,2}/g);
  return tokens ? tokens.filter(Boolean) : [cleaned];
}

/**
 * Validate Taiwan Mandarin structured output without fabricating missing Pinyin or altering English code-switching.
 */
export function validateTaiwanOutput(payload: {
  tw?: string;
  pinyin?: string;
  natural_tw?: string;
  natural_pinyin?: string;
}): GuardrailValidationResult {
  const warnings: string[] = [];

  if (payload.tw) {
    if (containsSimplifiedChinese(payload.tw)) {
      warnings.push('tw_contains_possible_simplified_characters');
    }
    warnings.push(...detectMainlandLexicalWarnings(payload.tw));
    warnings.push(...checkPinyinAlignmentHeuristic(payload.tw, payload.pinyin || ''));
  }

  if (payload.natural_tw) {
    if (containsSimplifiedChinese(payload.natural_tw)) {
      warnings.push('natural_tw_contains_possible_simplified_characters');
    }
    warnings.push(...detectMainlandLexicalWarnings(payload.natural_tw));
    if (containsChineseCharacters(payload.natural_tw) && !payload.natural_pinyin?.trim()) {
      warnings.push('missing_natural_pinyin_for_chinese_output');
    }
  }

  return {
    valid: warnings.length === 0,
    warnings: Array.from(new Set(warnings)),
  };
}
