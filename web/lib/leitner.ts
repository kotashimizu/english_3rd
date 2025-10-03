import {
  ReviewItem,
  ReviewRequestOptions,
  Score,
  UpdateWordResult,
  WordEntry,
  LeitnerBox,
} from "./types";

const INTERVAL_BY_BOX: Record<LeitnerBox, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 14,
};

const clampBox = (value: number): LeitnerBox => {
  if (value < 1) return 1;
  if (value > 5) return 5;
  return value as LeitnerBox;
};

const toDateKey = (date: Date) => date.toISOString().split("T")[0];

export const scheduleNextReview = (
  box: LeitnerBox,
  baseDate: Date = new Date(),
): string => {
  const interval = INTERVAL_BY_BOX[box];
  const next = new Date(baseDate);
  next.setDate(next.getDate() + interval);
  return toDateKey(next);
};

export const applyScoreToWord = (
  word: WordEntry,
  score: Score,
  timestamp: Date = new Date(),
): UpdateWordResult => {
  const isSuccess = score === 2;
  const newBox = isSuccess ? clampBox(word.box + 1) : 1;
  const newStreak = isSuccess ? word.correctStreak + 1 : 0;
  const intervalDays = INTERVAL_BY_BOX[newBox];

  const updated: WordEntry = {
    ...word,
    box: newBox,
    correctStreak: newStreak,
    totalAttempts: word.totalAttempts + 1,
    lastSeen: timestamp.toISOString(),
    nextReview: scheduleNextReview(newBox, timestamp),
  };

  return { updated, reviewIntervalDays: intervalDays };
};

const isDue = (word: WordEntry, todayKey: string) => word.nextReview <= todayKey;

const sortByPriority = (a: WordEntry, b: WordEntry) => {
  if (a.box !== b.box) {
    return a.box - b.box;
  }
  const aLast = a.lastSeen ?? "";
  const bLast = b.lastSeen ?? "";
  return aLast.localeCompare(bLast);
};

export const buildReviewQueue = (
  words: WordEntry[],
  options: ReviewRequestOptions = {},
): ReviewItem[] => {
  const { limit = 15, includeNew = false, focusTag } = options;
  const todayKey = toDateKey(new Date());

  const scoped = focusTag
    ? words.filter((word) => word.tags.includes(focusTag))
    : [...words];

  const dueWords = scoped.filter((word) => isDue(word, todayKey));
  const sortedDue = dueWords.sort(sortByPriority);

  const queue: ReviewItem[] = sortedDue.map((word) => ({ ...word, due: true }));

  if (includeNew && queue.length < limit) {
    const newWords = scoped.filter(
      (word) => (!word.lastSeen || word.totalAttempts === 0) && !queue.find((item) => item.word === word.word),
    );

    for (const word of newWords) {
      if (queue.length >= limit) break;
      queue.push({ ...word, due: false });
    }
  }

  return queue.slice(0, limit);
};

export const summariseProgress = (words: WordEntry[]) => {
  const mastered = words.filter((word) => word.box === 5 || word.correctStreak >= 3).length;
  return {
    totalWords: words.length,
    mastered,
  };
};
