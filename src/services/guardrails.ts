/**
 * Taiwan Mandarin (Traditional Chinese) AI Guardrails.
 * - Preserves Taiwan Traditional Chinese, Taiwanese vocabulary, and English code-switching (LINE, Slack, API, etc.).
 * - Flags potential Simplified-only characters or missing Pinyin as soft warnings without mutating valid text or fabricating Pinyin.
 */

const SIMPLIFIED_ONLY_PATTERN =
  /[这们为么个说话请谢发电脑网页软件车门开关问题时间会对错没还经过进行业务系统数据库]/;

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
 * Validate Taiwan Mandarin structured output without fabricating missing Pinyin or altering English code-switching.
 */
export function validateTaiwanOutput(payload: {
  tw?: string;
  pinyin?: string;
  natural_tw?: string;
  natural_pinyin?: string;
}): GuardrailValidationResult {
  const warnings: string[] = [];

  if (payload.tw && containsSimplifiedChinese(payload.tw)) {
    warnings.push('tw_contains_possible_simplified_characters');
  }
  if (payload.natural_tw && containsSimplifiedChinese(payload.natural_tw)) {
    warnings.push('natural_tw_contains_possible_simplified_characters');
  }

  if (payload.tw && containsChineseCharacters(payload.tw) && !payload.pinyin?.trim()) {
    warnings.push('missing_pinyin_for_chinese_output');
  }
  if (
    payload.natural_tw &&
    containsChineseCharacters(payload.natural_tw) &&
    !payload.natural_pinyin?.trim()
  ) {
    warnings.push('missing_natural_pinyin_for_chinese_output');
  }

  return {
    valid: warnings.length === 0,
    warnings,
  };
}
