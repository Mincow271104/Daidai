import { getKeyFingerprint } from '../utils/keyFingerprint';

export type SpeechRegister = 'polite' | 'casual';

export const CONTEXT_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_CONTEXT_TURNS = 2;

export interface ContextTurnInput {
  session_id?: string;
  sender: 'me' | 'partner';
  spoken_text: string;
  translation_tw?: string;
  created_at: number;
}

const CONTEXT_DEPENDENT_ZH_PATTERNS = [
  /^(那|這|那個|這個|這樣|那樣|還有|還要|再|也|都|好嗎|可以嗎|多少|幾點|哪裡|哪個|為什麼|怎麼)/,
  /(的呢|呢？|呢\?|嗎？|嗎\?)$/,
];

const CONTEXT_DEPENDENT_VI_PATTERNS = [
  /^(thế|vậy|còn|cái đó|cái này|loại đó|loại này|như vậy|vậy thì|thêm|nữa|được không|bao nhiêu|ở đâu|khi nào|mấy giờ)/i,
  /^(còn\s+|thế\s+còn\s+|vậy\s+còn\s+)/i,
];

/**
 * Determine whether an utterance is genuinely context-dependent (ellipsis, omitted referent,
 * or follow-up pronoun) vs. a standalone complete utterance.
 */
export function isContextDependentUtterance(text: string, _sender?: 'me' | 'partner'): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;

  const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
  if (hasCjk) {
    if (CONTEXT_DEPENDENT_ZH_PATTERNS.some((re) => re.test(trimmed)) && trimmed.length <= 16) {
      return true;
    }
    return false;
  }

  if (CONTEXT_DEPENDENT_VI_PATTERNS.some((re) => re.test(trimmed))) {
    return true;
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length <= 3 && /\b(nữa|này|đó|kia|thêm|vậy|nhé)\b/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Select at most the 2 most recent eligible turns from the same active session
 * within the strict 5-minute TTL, excluding duplicates of the current utterance.
 */
export function selectEligibleContextTurns(
  turns: ContextTurnInput[],
  activeSessionId: string | undefined,
  currentUtterance: string,
  nowMs: number = Date.now()
): ContextTurnInput[] {
  if (!Array.isArray(turns) || turns.length === 0) return [];
  const normCurrent = currentUtterance.trim().toLowerCase();

  const eligible = turns.filter((t) => {
    if (!t || typeof t.spoken_text !== 'string') return false;
    if (activeSessionId && t.session_id && t.session_id !== activeSessionId) return false;
    if (typeof t.created_at !== 'number' || nowMs - t.created_at >= CONTEXT_TTL_MS || nowMs < t.created_at) {
      return false;
    }
    if (t.spoken_text.trim().toLowerCase() === normCurrent) return false;
    return true;
  });

  eligible.sort((a, b) => a.created_at - b.created_at);
  return eligible.slice(-MAX_CONTEXT_TURNS);
}

/**
 * Deterministic non-secret fingerprint of the bounded context window.
 */
export function buildContextFingerprint(turns: ContextTurnInput[]): string {
  if (!turns || turns.length === 0) return 'none';
  const canonical = turns
    .map((t) => `${t.sender}:${t.spoken_text.trim()}:${(t.translation_tw || '').trim()}`)
    .join('|');
  return getKeyFingerprint(canonical).slice(0, 16);
}

/**
 * Build cache key isolated by direction, field, register, and bounded context fingerprint.
 */
export function buildInstantCacheKey(params: {
  sender: 'me' | 'partner';
  fieldKey: string;
  normalizedText: string;
  register: SpeechRegister;
  contextFingerprint?: string;
}): string {
  const reg = params.register === 'casual' ? 'casual' : 'polite';
  const ctx = params.contextFingerprint && params.contextFingerprint !== 'none'
    ? params.contextFingerprint
    : null;
  if (ctx) {
    return `conv_ctx:${params.sender}:${params.fieldKey}:${reg}:${ctx}:${params.normalizedText}`;
  }
  return `conv_exact:${params.sender}:${params.fieldKey}:${reg}:${params.normalizedText}`;
}

export function buildContextPromptSection(turns: ContextTurnInput[]): string {
  if (!turns || turns.length === 0) return '';
  const lines = turns.map((t, idx) => {
    const who = t.sender === 'me' ? 'Người dùng' : 'Đối tác Đài Loan';
    const twPart = t.translation_tw ? ` (Phồn thể: "${t.translation_tw}")` : '';
    return `${idx + 1}. [${who}]: "${t.spoken_text}"${twPart}`;
  });
  return (
    '\nNGỮ CẢNH HỘI THOẠI GẦN NHẤT (tối đa 2 lượt trong 5 phút):\n' +
    lines.join('\n') +
    '\nCHỈ dùng ngữ cảnh trên để làm rõ từ bị lược bỏ/đại từ thay thế (ví dụ: "ly lớn", "cái đó"). Nếu câu mới mở chủ đề khác, KHÔNG kéo theo chủ đề cũ.\n'
  );
}

export function buildRegisterPromptSection(register: SpeechRegister): string {
  if (register === 'casual') {
    return (
      '\nSẮC THÁI XƯNG HÔ (REGISTER = CASUAL / THÂN MẬT): ' +
      'Dùng đại từ "你" và khẩu ngữ thân mật tự nhiên với bạn bè/đồng nghiệp quen tại Đài Loan (ví dụ tiểu từ cuối câu 喔, 啦, 呀, 嗎), ' +
      'NHƯNG giữ nguyên 100% ý nghĩa sự thật và nghĩa tiếng Việt/tiếng Anh.\n'
    );
  }
  return (
    '\nSẮC THÁI XƯNG HÔ (REGISTER = POLITE / LỊCH SỰ): ' +
    'Dùng sắc thái lịch sự chuẩn Đài Loan (ví dụ 請問, 不好意思, 麻煩您, 您 khi phù hợp với người lạ/khách hàng/đối tác), ' +
    'NHƯNG giữ nguyên 100% ý nghĩa sự thật và nghĩa tiếng Việt/tiếng Anh.\n'
  );
}
