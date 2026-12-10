export interface ValidationOutcome<T = unknown> {
  valid: boolean;
  errors: string[];
  data?: T;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

export function validateVocabTerm(term: unknown): ValidationOutcome {
  if (!term || typeof term !== 'object') {
    return { valid: false, errors: ['term_must_be_object'] };
  }
  const t = term as Record<string, unknown>;
  const errors: string[] = [];
  if (!isNonEmptyString(t.original_term)) errors.push('missing_original_term');
  if (!isNonEmptyString(t.tw_traditional)) errors.push('missing_tw_traditional');
  if (typeof t.pinyin !== 'string' || /[\u4e00-\u9fa5]/.test(t.pinyin)) {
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
