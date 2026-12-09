import { FSRS, generatorParameters, Card, Rating, Grade, State } from 'ts-fsrs';
import { FSRSState } from '../types';
import { getFSRSState, updateFSRSState } from '../database/repository';

export type UserFsrsRating = 'again' | 'hard' | 'good' | 'easy';

const params = generatorParameters({ enable_fuzz: true, maximum_interval: 365 });
const fsrs = new FSRS(params);

export function dbStateToCard(state: FSRSState): Card {
  // Ensure FSRS invariant: New (0) cards must have stability = 0 and difficulty = 0
  const isNew = state.state === 0;
  const stability = isNew ? 0 : Math.max(0, state.stability || 0);
  const difficulty = isNew || stability === 0 ? 0 : Math.max(0, state.difficulty || 0);

  return {
    due: new Date(state.next_review || Date.now()),
    stability,
    difficulty,
    elapsed_days: Math.max(0, state.elapsed_days || 0),
    scheduled_days: Math.max(0, state.scheduled_days || 0),
    reps: Math.max(0, state.reps || 0),
    lapses: Math.max(0, state.lapses || 0),
    state: (state.state || 0) as State,
    last_review: state.last_review ? new Date(state.last_review) : undefined,
  } as Card;
}

export function cardToDbState(vocabId: string, card: Card): FSRSState {
  return {
    vocab_id: vocabId,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.getTime(),
    next_review: card.due.getTime(),
  };
}

export function resolveFsrsRating(isCorrect: boolean, explicitRating?: UserFsrsRating): Grade {
  if (!isCorrect) return Rating.Again;
  switch (explicitRating) {
    case 'again':
      return Rating.Again;
    case 'hard':
      return Rating.Hard;
    case 'easy':
      return Rating.Easy;
    case 'good':
    default:
      return Rating.Good;
  }
}

/**
 * Pure FSRS scheduling calculation using official ts-fsrs semantics.
 * Never infers rating from response time (timeTakenMs).
 */
export function scheduleFsrsCard(
  dbState: FSRSState,
  isCorrect: boolean,
  explicitRating?: UserFsrsRating,
  now: Date = new Date()
): { newState: FSRSState; ratingUsed: Grade; intervalDays: number } {
  const card = dbStateToCard(dbState);
  const ratingUsed = resolveFsrsRating(isCorrect, explicitRating);
  const scheduling = fsrs.repeat(card, now);
  const result = scheduling[ratingUsed];
  const updatedCard = result.card;
  const newState = cardToDbState(dbState.vocab_id, updatedCard);

  if (!isCorrect || ratingUsed === Rating.Again) {
    newState.next_review = now.getTime() - 1000;
  }

  return {
    newState,
    ratingUsed,
    intervalDays: isCorrect && ratingUsed !== Rating.Again ? updatedCard.scheduled_days : 0,
  };
}

export async function recordAnswer(
  vocabId: string,
  isCorrect: boolean,
  _timeTakenMs?: number,
  explicitRating?: UserFsrsRating
): Promise<{ nextReviewDate: Date; intervalDays: number }> {
  const dbState = await getFSRSState(vocabId);
  if (!dbState) throw new Error(`No FSRS state for vocab: ${vocabId}`);

  const { newState, intervalDays } = scheduleFsrsCard(dbState, isCorrect, explicitRating);
  await updateFSRSState(newState);

  return {
    nextReviewDate: new Date(newState.next_review),
    intervalDays,
  };
}

export function getDaysUntilReview(nextReviewTimestamp: number): number {
  const now = Date.now();
  const diff = nextReviewTimestamp - now;
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
