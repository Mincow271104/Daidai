export interface ValidationOutcome<T = unknown> {
  valid: boolean;
  errors: string[];
  data?: T;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * Deterministically strip harmless parenthetical Hanzi glosses accidentally appended inside
 * an otherwise valid Latin tone-marked Pinyin string (e.g. "yún duān (雲端)" -> "yún duān").
 * Never fabricates missing Pinyin and never accepts strings that still lack Latin Pinyin or retain Hanzi.
 */
export function sanitizeParentheticalHanziFromPinyin(rawPinyin: unknown): {
  pinyin: string;
  normalized: boolean;
} {
  if (typeof rawPinyin !== 'string') {
    return { pinyin: '', normalized: false };
  }
  const trimmed = rawPinyin.trim();
  if (!trimmed || !/[\u4e00-\u9fa5]/.test(trimmed)) {
    return { pinyin: trimmed, normalized: false };
  }
  const stripped = trimmed
    .replace(/\s*[(（][^()（）]*[\u4e00-\u9fff][^()（）]*[)）]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const hasLatinPinyin = /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(stripped);
  const stillHasHanzi = /[\u4e00-\u9fa5]/.test(stripped);
  if (stripped && hasLatinPinyin && !stillHasHanzi) {
    return { pinyin: stripped, normalized: true };
  }
  return { pinyin: trimmed, normalized: false };
}

export function validateVocabTerm(term: unknown): ValidationOutcome {
  if (!term || typeof term !== 'object') {
    return { valid: false, errors: ['term_must_be_object'] };
  }
  const t = term as Record<string, unknown>;
  const errors: string[] = [];
  if (!isNonEmptyString(t.original_term)) errors.push('missing_original_term');
  if (!isNonEmptyString(t.tw_traditional)) errors.push('missing_tw_traditional');
  if (typeof t.pinyin !== 'string' || !t.pinyin.trim() || /[\u4e00-\u9fa5]/.test(t.pinyin)) {
    errors.push('invalid_pinyin_type');
  }
  if (t.vi !== undefined && typeof t.vi !== 'string') {
    errors.push('invalid_vi_type');
  }
  return { valid: errors.length === 0, errors, data: errors.length === 0 ? t : undefined };
}

export function validateTranslationResponse(payload: unknown): ValidationOutcome {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['response_must_be_object'] };
  }
  const p = payload as Record<string, unknown>;
  const errors: string[] = [];

  if (!isNonEmptyString(p.translation_tw) && !isNonEmptyString(p.tw_traditional)) {
    errors.push('missing_traditional_chinese_translation');
  }
  if (typeof p.pinyin !== 'string') {
    errors.push('invalid_pinyin_type');
  }
  if (p.chunks !== undefined && !Array.isArray(p.chunks)) {
    errors.push('chunks_must_be_array');
  }
  if (p.terms !== undefined) {
    if (!Array.isArray(p.terms)) {
      errors.push('terms_must_be_array');
    } else {
      for (let i = 0; i < p.terms.length; i++) {
        const tv = validateVocabTerm(p.terms[i]);
        if (!tv.valid) {
          errors.push(`term_${i}:${tv.errors.join(',')}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, data: errors.length === 0 ? p : undefined };
}

export function validateAiQuest(quest: unknown): ValidationOutcome {
  if (!quest || typeof quest !== 'object') {
    return { valid: false, errors: ['quest_must_be_object'] };
  }
  const q = quest as Record<string, unknown>;
  const errors: string[] = [];
  if (!isNonEmptyString(q.question)) errors.push('missing_question');
  if (!Array.isArray(q.options)) errors.push('options_must_be_array');
  if (typeof q.correct_index !== 'number' || !Number.isInteger(q.correct_index)) {
    errors.push('invalid_correct_index');
  } else if (Array.isArray(q.options) && q.options.length > 0 && (q.correct_index < 0 || q.correct_index >= q.options.length)) {
    errors.push('correct_index_out_of_bounds');
  }

  return { valid: errors.length === 0, errors, data: errors.length === 0 ? q : undefined };
}

export function validateAiChatResponse(payload: unknown): ValidationOutcome {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['aichat_must_be_object'] };
  }
  const p = payload as Record<string, unknown>;
  const errors: string[] = [];
  if (!isNonEmptyString(p.content)) errors.push('missing_content');
  if (p.tw !== undefined && typeof p.tw !== 'string') errors.push('invalid_tw_type');
  if (p.pinyin !== undefined && typeof p.pinyin !== 'string') errors.push('invalid_pinyin_type');
  return { valid: errors.length === 0, errors, data: errors.length === 0 ? p : undefined };
}

export function validateDialogueTurnResponse(turn: unknown): ValidationOutcome {
  if (!turn || typeof turn !== 'object') {
    return { valid: false, errors: ['dialogue_turn_must_be_object'] };
  }
  const t = turn as Record<string, unknown>;
  const errors: string[] = [];
  if (!isNonEmptyString(t.character_tw)) errors.push('missing_character_tw');
  if (typeof t.character_pinyin !== 'string') errors.push('invalid_character_pinyin');
  if (!Array.isArray(t.options) || t.options.length === 0) {
    errors.push('options_must_be_non_empty_array');
  } else {
    for (let i = 0; i < t.options.length; i++) {
      const opt = t.options[i] as Record<string, unknown> | null;
      if (!opt || typeof opt !== 'object') {
        errors.push(`option_${i}_not_object`);
        continue;
      }
      if (!isNonEmptyString(opt.tw)) errors.push(`option_${i}_missing_tw`);
      if (typeof opt.pinyin !== 'string') errors.push(`option_${i}_invalid_pinyin`);
      if (opt.explanation !== undefined && typeof opt.explanation !== 'string') {
        errors.push(`option_${i}_invalid_explanation`);
      }
    }
  }
  return { valid: errors.length === 0, errors, data: errors.length === 0 ? t : undefined };
}

export function validateAnalysisResult(
  payload: unknown,
  options?: { expectedSpeech?: boolean }
): ValidationOutcome {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['analysis_must_be_object'] };
  }
  const p = payload as Record<string, unknown>;
  const errors: string[] = [];
  const expectedSpeech = options?.expectedSpeech !== false;

  if (typeof p.transcribed_text !== 'string') {
    errors.push('invalid_transcribed_text_type');
  } else if (expectedSpeech && p.transcribed_text.trim().length === 0) {
    errors.push('missing_transcribed_text');
  } else if (!expectedSpeech && p.transcribed_text.trim().length > 0) {
    errors.push('unexpected_speech_on_silence_control');
  }

  if (!Array.isArray(p.items)) {
    errors.push('items_must_be_array');
  } else if (expectedSpeech && p.items.length === 0) {
    errors.push('items_must_not_be_empty');
  } else if (!expectedSpeech && p.items.length > 0) {
    errors.push('unexpected_items_on_silence_control');
  } else {
    for (let i = 0; i < p.items.length; i++) {
      const item = p.items[i] as Record<string, unknown> | null;
      if (!item || typeof item !== 'object') {
        errors.push(`item_${i}_not_object`);
        continue;
      }
      if (!isNonEmptyString(item.sentence_en)) errors.push(`item_${i}_missing_sentence_en`);
      if (!isNonEmptyString(item.sentence_tw)) errors.push(`item_${i}_missing_sentence_tw`);
      if (typeof item.pinyin !== 'string' || /[\u4e00-\u9fa5]/.test(item.pinyin)) {
        errors.push(`item_${i}_invalid_pinyin`);
      }
      if (!isNonEmptyString(item.vi)) errors.push(`item_${i}_missing_vi`);
      if (!isNonEmptyString(item.topic)) errors.push(`item_${i}_missing_topic`);
      if (!Array.isArray(item.chunks) || item.chunks.some((c) => !isNonEmptyString(c))) {
        errors.push(`item_${i}_invalid_chunks`);
      }
      if (!Array.isArray(item.terms)) {
        errors.push(`item_${i}_terms_must_be_array`);
      } else {
        for (let j = 0; j < item.terms.length; j++) {
          const tv = validateVocabTerm(item.terms[j]);
          if (!tv.valid) {
            errors.push(`item_${i}_term_${j}:${tv.errors.join(',')}`);
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, data: errors.length === 0 ? p : undefined };
}

export function validateConversationTranslationContract(
  payload: unknown,
  options?: { sender?: 'me' | 'partner'; lang?: 'vi' | 'en'; expectedSpeech?: boolean }
): ValidationOutcome {
  const base = validateTranslationResponse(payload);
  const errors = [...base.errors];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors };
  }
  const p = payload as Record<string, unknown>;
  const expectedSpeech = options?.expectedSpeech !== false;

  if (typeof p.spoken_text !== 'string') {
    errors.push('invalid_spoken_text_type');
  } else if (expectedSpeech && p.spoken_text.trim().length === 0) {
    errors.push('missing_spoken_text');
  }

  if (typeof p.pinyin === 'string' && /[\u4e00-\u9fa5]/.test(p.pinyin)) {
    errors.push('pinyin_contains_cjk');
  }

  if (options?.lang === 'en') {
    if (!isNonEmptyString(p.translation_en) && !isNonEmptyString(p.translation_vi)) {
      errors.push('missing_english_or_vietnamese_gloss');
    }
  } else if (!isNonEmptyString(p.translation_vi)) {
    errors.push('missing_vietnamese_gloss');
  }

  if (Array.isArray(p.chunks)) {
    if (p.chunks.some((c) => !isNonEmptyString(c))) {
      errors.push('chunks_contain_empty_element');
    } else if (isNonEmptyString(p.translation_tw)) {
      const cleanCjk = (s: string) => s.replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '').toLowerCase();
      const joined = cleanCjk(p.chunks.map(String).join(''));
      const target = cleanCjk(p.translation_tw);
      if (joined && target && joined !== target) {
        errors.push('chunks_mismatch_translation_tw');
      }
    }
  }

  return { valid: errors.length === 0, errors, data: errors.length === 0 ? p : undefined };
}
