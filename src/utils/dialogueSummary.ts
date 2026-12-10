import { DialogueOption, DialogueTurn } from '../types';

export interface ResolvedTurnRoles {
  userRole: string;
  partnerRole: string;
}

export function resolveTurnRoles(turn?: Partial<DialogueTurn> | null): ResolvedTurnRoles {
  const userRole = turn?.user_role_name && turn.user_role_name.trim()
    ? turn.user_role_name.trim()
    : 'Bạn';
  const partnerRole = turn?.character_name && turn.character_name.trim()
    ? turn.character_name.trim()
    : 'Đối tác Đài Loan';
  return { userRole, partnerRole };
}

export function getOptionExplanation(
  option: DialogueOption | undefined,
  isCorrect: boolean,
  betterOption?: DialogueOption
): string {
  if (option?.explanation && option.explanation.trim()) {
    return option.explanation.trim();
  }
  if (isCorrect) {
    return 'Cách diễn đạt tự nhiên, lịch sự và phù hợp với ngữ cảnh giao tiếp tại Đài Loan.';
  }
  if (betterOption?.tw) {
    return `Cách nói này chưa thật tự nhiên hoặc chưa đúng ngữ cảnh. Gợi ý phù hợp hơn: "${betterOption.tw}".`;
  }
  return 'Cách nói này chưa thật tự nhiên hoặc chưa phù hợp với ngữ cảnh hiện tại.';
}

export interface RecapSentenceEntry {
  tw: string;
  pinyin: string;
  vi: string;
  en: string;
  speakerRole?: 'user' | 'partner';
}

export interface DialogueSummaryData {
  scenarioTitle: string;
  userRole: string;
  partnerRole: string;
  completedTurns: number;
  correctCount: number;
  expressions: RecapSentenceEntry[];
  reminders: string[];
}

export function buildDialogueSummary(params: {
  scenarioTitle: string;
  turns: DialogueTurn[];
  selectedIndices: number[];
  recapSentences: RecapSentenceEntry[];
  shownExplanations: string[];
}): DialogueSummaryData {
  const firstTurn = params.turns[0];
  const { userRole, partnerRole } = resolveTurnRoles(firstTurn);
  const completedTurns = Math.min(params.selectedIndices.length, params.turns.length);
  let correctCount = 0;
  for (let i = 0; i < completedTurns; i++) {
    if (params.selectedIndices[i] === params.turns[i]?.correct_index) {
      correctCount += 1;
    }
  }

  // Deduplicate expressions by Traditional Chinese text while preserving order
  const seenTw = new Set<string>();
  const expressions: RecapSentenceEntry[] = [];
  for (const s of params.recapSentences) {
    const key = (s.tw || '').trim();
    if (!key || seenTw.has(key)) continue;
    seenTw.add(key);
    expressions.push(s);
  }

  const reminders = Array.from(
    new Set(params.shownExplanations.map((e) => e.trim()).filter(Boolean))
  ).slice(0, 4);

  return {
    scenarioTitle: params.scenarioTitle || 'Hội thoại nhập vai',
    userRole,
    partnerRole,
    completedTurns,
    correctCount,
    expressions,
    reminders,
  };
}
