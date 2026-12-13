import { DialogueOption, DialogueTurn } from '../types';
import { t, translate } from '../i18n';
import { AppLanguage } from '../i18n/types';
import { getRuntimeAppLanguage } from '../i18n/runtime';
import { getScenarioRoleLabel } from '../constants/scenarios';

export interface ResolvedTurnRoles {
  userRole: string;
  partnerRole: string;
}

export function resolveTurnRoles(
  turn?: Partial<DialogueTurn> | null,
  lang: AppLanguage = getRuntimeAppLanguage()
): ResolvedTurnRoles {
  const userRole = getScenarioRoleLabel(
    turn?.user_role_name,
    translate(lang, 'dialogueSummary.defaultUserRole'),
    lang
  );
  const partnerRole = getScenarioRoleLabel(
    turn?.character_name,
    translate(lang, 'dialogueSummary.defaultPartnerRole'),
    lang
  );
  return { userRole, partnerRole };
}

export function getOptionExplanation(
  option: DialogueOption | undefined,
  isCorrect: boolean,
  betterOption?: DialogueOption,
  lang: AppLanguage = getRuntimeAppLanguage()
): string {
  if (lang === 'en') {
    if (option?.explanation_en && option.explanation_en.trim()) {
      return option.explanation_en.trim();
    }
  } else if (option?.explanation && option.explanation.trim()) {
    return option.explanation.trim();
  }
  if (isCorrect) {
    return translate(lang, 'dialogueSummary.naturalExplanation');
  }
  if (betterOption?.tw) {
    return translate(lang, 'dialogueSummary.betterSuggestion', { tw: betterOption.tw });
  }
  return translate(lang, 'dialogueSummary.unnaturalFallback');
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
  lang?: AppLanguage;
}): DialogueSummaryData {
  const effLang = params.lang ?? getRuntimeAppLanguage();
  const firstTurn = params.turns[0];
  const { userRole, partnerRole } = resolveTurnRoles(firstTurn, effLang);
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
    scenarioTitle: params.scenarioTitle || translate(effLang, 'dialogueSummary.defaultScenarioTitle'),
    userRole,
    partnerRole,
    completedTurns,
    correctCount,
    expressions,
    reminders,
  };
}
