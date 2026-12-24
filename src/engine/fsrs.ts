import type { LearningState, ReviewRating } from '../types/nexus';

// Parâmetros base inspirados no FSRS-4.5
const FSRS_WEIGHTS = {
  initStability: {
    1: 0.4, // Novamente (~10h -> tratado como curto intervalo em minutos na interface)
    2: 1.2, // Difícil
    3: 3.1, // Bom
    4: 7.5, // Fácil
  } as Record<ReviewRating, number>,
  initDifficulty: 5.0,
  decay: -0.5,
  factor: 19 / 81, // garante R(S, S) = 0.9
  desiredRetention: 0.9,
  maxIntervalDays: 3650,
};

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function createInitialLearningState(questionId: string, nowIso = new Date().toISOString()): LearningState {
  return {
    questionId,
    stability: 0,
    difficulty: FSRS_WEIGHTS.initDifficulty,
    dueDate: nowIso,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    lastReviewedAt: null,
  };
}

/**
 * Calcula a probabilidade estimada de retenção (Retrievability) no FSRS.
 */
export function computeRetrievability(elapsedDays: number, stabilityDays: number): number {
  if (stabilityDays <= 0) return 0;
  const t = Math.max(0, elapsedDays);
  return Math.pow(1 + (FSRS_WEIGHTS.factor * t) / stabilityDays, FSRS_WEIGHTS.decay);
}

/**
 * Converte estabilidade para intervalo alvo com base na retenção desejada.
 */
export function nextIntervalFromStability(stabilityDays: number, retention = FSRS_WEIGHTS.desiredRetention): number {
  const raw =
    (stabilityDays / FSRS_WEIGHTS.factor) * (Math.pow(retention, 1 / FSRS_WEIGHTS.decay) - 1);
  return clamp(Math.round(raw * 10) / 10, 0.007, FSRS_WEIGHTS.maxIntervalDays);
}

/**
 * Aplica uma avaliação FSRS e retorna o novo estado de aprendizagem sem destruir progresso anterior.
 */
export function scheduleReview(
  prevState: LearningState | undefined,
  questionId: string,
  rating: ReviewRating,
  now: Date = new Date()
): LearningState {
  const base = prevState ?? createInitialLearningState(questionId, now.toISOString());
  const isFirstReview = base.repetitions === 0 || base.lastReviewedAt === null || base.stability <= 0;

  let nextStability: number;
  let nextDifficulty: number;
  let nextIntervalDays: number;
  let nextRepetitions = base.repetitions + 1;
  let nextLapses = base.lapses;

  if (isFirstReview) {
    nextStability = FSRS_WEIGHTS.initStability[rating];
    nextDifficulty = clamp(FSRS_WEIGHTS.initDifficulty - (rating - 3) * 0.9, 1, 10);
    if (rating === 1) {
      nextIntervalDays = 10 / (24 * 60); // 10 minutos
      nextLapses += 1;
    } else if (rating === 2) {
      nextIntervalDays = 1;
    } else if (rating === 3) {
      nextIntervalDays = 3;
    } else {
      nextIntervalDays = 7;
    }
  } else {
    const lastMs = Date.parse(base.lastReviewedAt!);
    const elapsedDays = Number.isFinite(lastMs) ? Math.max(0, (now.getTime() - lastMs) / MS_PER_DAY) : 0;
    const retrievability = computeRetrievability(elapsedDays, base.stability);

    // Atualização de dificuldade FSRS
    const difficultyDelta = -0.65 * (rating - 3);
    const meanReverted = 0.08 * (FSRS_WEIGHTS.initDifficulty - base.difficulty);
    nextDifficulty = clamp(base.difficulty + difficultyDelta + meanReverted, 1, 10);

    if (rating === 1) {
      // Esquecimento: reduz estabilidade de forma gradual (preservando parte da memória consolidada)
      const retainedFactor = Math.max(0.28, 0.55 - Math.min(0.2, nextLapses * 0.04));
      nextStability = clamp(Math.max(0.4, base.stability * retainedFactor), 0.4, FSRS_WEIGHTS.maxIntervalDays);
      nextIntervalDays = 10 / (24 * 60); // Revisão rápida em 10 minutos
      nextLapses += 1;
    } else {
      // Sucesso: ganho depende da dificuldade, estabilidade atual e retrievability
      const difficultyBonus = (11 - nextDifficulty) / 10;
      const recallBonus = Math.exp(0.95 * (1 - retrievability));
      const ratingFactor = rating === 2 ? 0.78 : rating === 3 ? 1.0 : 1.38;
      const growth =
        1 +
        0.55 *
          ratingFactor *
          (0.45 + difficultyBonus) *
          Math.pow(Math.max(base.stability, 0.5), -0.14) *
          recallBonus;

      nextStability = clamp(Math.max(base.stability * 1.1, base.stability * growth), 0.5, FSRS_WEIGHTS.maxIntervalDays);
      nextIntervalDays = nextIntervalFromStability(nextStability);

      if (rating === 2) {
        nextIntervalDays = Math.max(1, Math.round(nextIntervalDays * 0.8));
      } else if (rating === 3) {
        nextIntervalDays = Math.max(1, Math.round(nextIntervalDays));
      } else {
        nextIntervalDays = Math.max(2, Math.round(nextIntervalDays * 1.25));
      }
    }
  }

  const dueDateMs = now.getTime() + nextIntervalDays * MS_PER_DAY;

  return {
    questionId,
    stability: Number(nextStability.toFixed(3)),
    difficulty: Number(nextDifficulty.toFixed(2)),
    intervalDays: Number(nextIntervalDays.toFixed(4)),
    dueDate: new Date(dueDateMs).toISOString(),
    repetitions: nextRepetitions,
    lapses: nextLapses,
    lastReviewedAt: now.toISOString(),
  };
}

export function isQuestionDue(state: LearningState | undefined, now: Date = new Date()): boolean {
  if (!state) return true;
  const dueMs = Date.parse(state.dueDate);
  if (!Number.isFinite(dueMs)) return true;
  return dueMs <= now.getTime();
}

export function formatIntervalLabel(intervalDays: number, language: 'pt-BR' | 'en' = 'pt-BR'): string {
  const isEn = language === 'en';
  if (intervalDays < 1 / 24) {
    const mins = Math.max(1, Math.round(intervalDays * 24 * 60));
    return `${mins} min`;
  }
  if (intervalDays < 1) {
    const hours = Math.max(1, Math.round(intervalDays * 24));
    return `${hours} h`;
  }
  if (intervalDays < 30) {
    const days = Math.round(intervalDays);
    if (isEn) return days === 1 ? '1 day' : `${days} days`;
    return days === 1 ? '1 dia' : `${days} dias`;
  }
  if (intervalDays < 365) {
    const months = Math.max(1, Math.round(intervalDays / 30));
    if (isEn) return months === 1 ? '1 mo' : `${months} mos`;
    return months === 1 ? '1 mês' : `${months} meses`;
  }
  const years = Math.round((intervalDays / 365) * 10) / 10;
  if (isEn) return years === 1 ? '1 yr' : `${years} yrs`;
  return years === 1 ? '1 ano' : `${String(years).replace('.', ',')} anos`;
}

export function previewRatingIntervals(
  prevState: LearningState | undefined,
  questionId: string,
  now: Date = new Date(),
  language: 'pt-BR' | 'en' = 'pt-BR'
): Record<ReviewRating, string> {
  return {
    1: formatIntervalLabel(scheduleReview(prevState, questionId, 1, now).intervalDays, language),
    2: formatIntervalLabel(scheduleReview(prevState, questionId, 2, now).intervalDays, language),
    3: formatIntervalLabel(scheduleReview(prevState, questionId, 3, now).intervalDays, language),
    4: formatIntervalLabel(scheduleReview(prevState, questionId, 4, now).intervalDays, language),
  };
}
