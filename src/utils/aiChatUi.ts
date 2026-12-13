import { AiChatMessage, AiChatMetadata, PhraseRole } from '../types';
import { AppLanguage } from '../i18n/types';
import { resolveAppLanguage } from '../i18n/locale';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { translate } from '../i18n';

export interface PhraseBadgeInfo {
  role: PhraseRole;
  label: string;
  badgeStyleKey: 'phraseBadgeRecommended' | 'phraseBadgeQuote' | 'phraseBadgeAnalysis' | 'phraseBadgeVocab';
  textStyleKey: 'phraseBadgeTextRecommended' | 'phraseBadgeTextQuote' | 'phraseBadgeTextAnalysis' | 'phraseBadgeTextVocab';
}

export const VALID_PHRASE_ROLES: readonly PhraseRole[] = [
  'recommended',
  'quote',
  'analysis',
  'vocab',
];

export function isValidPhraseRole(val: unknown): val is PhraseRole {
  return typeof val === 'string' && (VALID_PHRASE_ROLES as readonly string[]).includes(val);
}

/**
 * Extract phrase_role from an AI reply or metadata (object or JSON string)
 * ONLY if it belongs to the approved PhraseRole union. Returns null otherwise.
 */
export function extractValidPhraseRole(
  item?: { phrase_role?: unknown } | null,
  metadata?: string | AiChatMetadata | null
): PhraseRole | null {
  if (item && isValidPhraseRole(item.phrase_role)) {
    return item.phrase_role;
  }
  let metaObj: AiChatMetadata | null = null;
  if (typeof metadata === 'string' && metadata.trim()) {
    try {
      metaObj = JSON.parse(metadata);
    } catch {
      metaObj = null;
    }
  } else if (metadata && typeof metadata === 'object') {
    metaObj = metadata;
  }
  if (metaObj && isValidPhraseRole(metaObj.phrase_role)) {
    return metaObj.phrase_role;
  }
  return null;
}

/**
 * Xác định chính xác vai trò của nội dung tiếng Hoa trong phản hồi AI Chatbot:
 * - 'recommended': Câu khuyên người học nói / sử dụng trong giao tiếp chuẩn Đài Loan.
 * - 'quote': Câu trích dẫn từ đối tác, đồng nghiệp hoặc người bản địa nói với người dùng.
 * - 'analysis': Câu đang được mổ xẻ, phân tích lỗi ngữ pháp hoặc kiểm tra độ tự nhiên.
 * - 'vocab': Từ vựng đơn lẻ, thuật ngữ hoặc cụm từ ngắn không phải câu hoàn chỉnh.
 * 
 * Tuyệt đối không dùng độ dài chuỗi làm tiêu chí duy nhất.
 */
export function resolvePhraseRole(
  item: { tw?: string; content?: string; phrase_role?: PhraseRole | unknown },
  metadataObj?: AiChatMetadata | null
): PhraseRole {
  // 1. Prioritize explicitly validated role from schema or metadata
  const explicitRole = extractValidPhraseRole(item, metadataObj);
  if (explicitRole) {
    return explicitRole;
  }

  const tw = (item.tw || '').trim();
  if (!tw) return 'vocab';

  const content = (item.content || '').toLowerCase();

  // 2. Detect analysis context (Vietnamese & English grammar/naturalness evaluation)
  const isAnalysisContext =
    content.includes('không hẳn là sai ngữ pháp') ||
    content.includes('ít tự nhiên và rườm rà') ||
    content.includes('chồng chéo') ||
    content.includes('trùng lặp') ||
    content.includes('dư từ') ||
    content.includes('phân tích vai trò') ||
    content.includes('câu được người dùng phân tích') ||
    content.includes('câu này có tự nhiên không') ||
    content.includes('not grammatically wrong') ||
    content.includes('grammatically awkward') ||
    content.includes('sounds unnatural') ||
    content.includes('a bit unnatural') ||
    content.includes('less natural') ||
    content.includes('redundant') ||
    content.includes('repetitive wording') ||
    content.includes('sentence you are analyzing') ||
    content.includes('sentence being analyzed') ||
    content.includes('naturalness check') ||
    content.includes('is this sentence natural');

  if (isAnalysisContext) {
    return 'analysis';
  }

  // 3. Detect quote context (partner/colleague utterance being interpreted)
  const isQuoteContext =
    content.includes('đồng nghiệp') ||
    content.includes('đối tác') ||
    content.includes('người khác nói') ||
    content.includes('họ nói') ||
    content.includes('tín hiệu hoãn binh') ||
    content.includes('lời chào xã giao') ||
    content.includes('đáp lại khi bạn đề xuất') ||
    content.includes('your colleague said') ||
    content.includes('a colleague said') ||
    content.includes('when a colleague says') ||
    content.includes('your partner said') ||
    content.includes('when your partner says') ||
    content.includes('the other person said') ||
    content.includes('they are saying') ||
    content.includes('when someone tells you') ||
    content.includes('what they mean when they say') ||
    content.includes('polite stall') ||
    content.includes('in response to your proposal');

  // If tw is a partner/colleague quote in social/workplace context
  if (isQuoteContext && tw.length >= 3) {
    return 'quote';
  }

  // 4. Nhận diện câu giao tiếp hoàn chỉnh / câu khuyên dùng (Recommended):
  // Dấu hiệu: có cấu trúc câu (chủ ngữ - vị ngữ, mệnh đề, trợ từ ngữ khí, đại từ xưng hô, động từ yêu cầu)
  const hasSentenceStructure =
    /[，。？！,?!~…]/.test(tw) ||
    tw.startsWith('請') ||
    tw.startsWith('麻煩') ||
    tw.startsWith('不好意思') ||
    tw.includes('幫我') ||
    tw.includes('我要') ||
    tw.includes('我想') ||
    tw.includes('可以') ||
    tw.includes('沒辦法') ||
    tw.includes('手頭') ||
    tw.includes('借') ||
    tw.endsWith('嗎') ||
    tw.endsWith('呢') ||
    tw.endsWith('吧') ||
    tw.endsWith('喔') ||
    tw.endsWith('哦') ||
    tw.endsWith('了');

  if (hasSentenceStructure && tw.length >= 4) {
    return 'recommended';
  }

  // 5. Nếu là từ ngữ đơn lẻ, thuật ngữ ngắn (<= 4 chữ không có vị ngữ) -> Từ vựng
  return 'vocab';
}

/**
 * Trả về thông tin đầy đủ của Badge hiển thị trên giao diện người dùng
 */
export function getPhraseBadgeInfo(
  item: { tw?: string; content?: string; phrase_role?: PhraseRole | unknown },
  metadataObj?: AiChatMetadata | null,
  lang: AppLanguage = getRuntimeAppLanguage()
): PhraseBadgeInfo {
  const effLang = resolveAppLanguage(lang);
  const role = resolvePhraseRole(item, metadataObj);

  switch (role) {
    case 'analysis':
      return {
        role,
        label: translate(effLang, 'aiChat.badgeAnalysis'),
        badgeStyleKey: 'phraseBadgeAnalysis',
        textStyleKey: 'phraseBadgeTextAnalysis',
      };
    case 'quote':
      return {
        role,
        label: translate(effLang, 'aiChat.badgeQuote'),
        badgeStyleKey: 'phraseBadgeQuote',
        textStyleKey: 'phraseBadgeTextQuote',
      };
    case 'recommended':
      return {
        role,
        label: metadataObj
          ? translate(effLang, 'aiChat.badgeRecommended')
          : translate(effLang, 'aiChat.badgeRecommendedSimple'),
        badgeStyleKey: 'phraseBadgeRecommended',
        textStyleKey: 'phraseBadgeTextRecommended',
      };
    case 'vocab':
    default:
      return {
        role: 'vocab',
        label: translate(effLang, 'aiChat.badgeVocab'),
        badgeStyleKey: 'phraseBadgeVocab',
        textStyleKey: 'phraseBadgeTextVocab',
      };
  }
}

/**
 * Đánh giá tính hiển thị của các khu vực trên Card giao diện
 */
export function getCollapsibleVisibility(
  item: { tw?: string; metadata?: string; explanation?: string; content?: string; vi?: string },
  metadataObj?: AiChatMetadata | null
) {
  const hasTw = !!item.tw && item.tw.trim().length > 0;
  const hasThought = !!metadataObj?.thought_summary && metadataObj.thought_summary.trim().length > 0;
  const hasVariations = !!metadataObj?.variations && metadataObj.variations.length > 0;
  const hasVocab = !!metadataObj?.key_words && metadataObj.key_words.length > 0;
  const hasCulture = !!metadataObj?.cultural_insight && metadataObj.cultural_insight.trim().length > 0;
  const hasAnyCollapsible = hasVariations || hasVocab || hasCulture;

  const isExplanationDuplicate =
    !item.explanation ||
    item.explanation.trim() === item.content?.trim() ||
    item.explanation.trim() === item.vi?.trim();

  const showExplanationBox = !!item.explanation && item.explanation.trim().length > 0 && !isExplanationDuplicate;

  return {
    hasTw,
    hasThought,
    hasVariations,
    variationsCount: metadataObj?.variations?.length || 0,
    hasVocab,
    vocabCount: metadataObj?.key_words?.length || 0,
    hasCulture,
    hasAnyCollapsible,
    showExplanationBox,
  };
}
