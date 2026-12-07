export interface Sm2Input {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
}

export interface Sm2Result extends Sm2Input {
  status: 'new' | 'learning' | 'review' | 'mastered';
  nextReviewAt: Date;
}

/**
 * SM-2 Spaced Repetition algorithm adapted to 4 user ratings:
 * quality: 1 = Снова (Again), 2 = Трудно (Hard), 3 = Хорошо (Good), 4 = Легко (Easy)
 */
export function calculateSm2(prev: Sm2Input, quality: 1 | 2 | 3 | 4): Sm2Result {
  const qMap: Record<1 | 2 | 3 | 4, number> = {
    1: 1,
    2: 3,
    3: 4,
    4: 5,
  };
  const q = qMap[quality];

  let easeFactor = prev.easeFactor;
  let repetitions = prev.repetitions;
  let intervalDays = prev.intervalDays;
  let lapses = prev.lapses;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
  } else {
    if (repetitions === 0) {
      intervalDays = quality === 4 ? 3 : 1;
    } else if (repetitions === 1) {
      intervalDays = quality === 2 ? 3 : 6;
    } else {
      const mult = quality === 2 ? 0.8 : quality === 4 ? 1.3 : 1.0;
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor * mult));
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const nextReviewAt = new Date();
  if (intervalDays === 0) {
    nextReviewAt.setMinutes(nextReviewAt.getMinutes() + 10);
  } else {
    nextReviewAt.setDate(nextReviewAt.getDate() + intervalDays);
  }

  let status: Sm2Result['status'] = 'learning';
  if (repetitions >= 4 && intervalDays >= 14) {
    status = 'mastered';
  } else if (repetitions >= 2) {
    status = 'review';
  }

  return {
    easeFactor: Number(easeFactor.toFixed(2)),
    intervalDays,
    repetitions,
    lapses,
    status,
    nextReviewAt,
  };
}
