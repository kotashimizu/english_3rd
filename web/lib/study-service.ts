import { applyScoreToWord, buildReviewQueue } from "./leitner";
import { getPersistenceAdapter } from "./persistence";
import {
  AttemptRecord,
  ReviewItem,
  ReviewRequestOptions,
  Score,
  UpdateWordResult,
  WordEntry,
} from "./types";

const getPersistence = () => getPersistenceAdapter();

export const listWords = async (): Promise<WordEntry[]> => {
  const persistence = await getPersistence();
  return persistence.getWords();
};

export const listPairs = async () => {
  const persistence = await getPersistence();
  return persistence.getPairs();
};

export const listSentences = async () => {
  const persistence = await getPersistence();
  return persistence.getSentences();
};

export const getReviewQueue = async (
  options: ReviewRequestOptions = {},
): Promise<ReviewItem[]> => {
  const persistence = await getPersistence();
  const words = await persistence.getWords();
  return buildReviewQueue(words, options);
};

export interface RecordAttemptInput {
  word: string;
  score: Score;
  heardText?: string;
  note?: string;
}

export interface RecordAttemptResult extends UpdateWordResult {
  attempt: AttemptRecord;
}

export const recordAttempt = async (
  input: RecordAttemptInput,
): Promise<RecordAttemptResult> => {
  const { word: wordId, score, heardText, note } = input;
  const persistence = await getPersistence();
  const words = await persistence.getWords();
  const target = words.find((entry) => entry.word === wordId);

  if (!target) {
    throw new Error(`Word not found: ${wordId}`);
  }

  const now = new Date();
  const update = applyScoreToWord(target, score, now);
  const attempt: AttemptRecord = {
    timestamp: now.toISOString(),
    word: wordId,
    score,
    heardText,
    note,
  };

  const updatedWords = words.map((entry) =>
    entry.word === wordId ? update.updated : entry,
  );

  await persistence.saveWords(updatedWords);
  await persistence.appendAttempt(attempt);

  return { ...update, attempt };
};

export const getAttempts = async () => {
  const persistence = await getPersistence();
  return persistence.getAttempts();
};
