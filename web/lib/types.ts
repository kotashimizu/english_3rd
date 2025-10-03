export type LeitnerBox = 1 | 2 | 3 | 4 | 5;

export interface WordEntry {
  word: string;
  box: LeitnerBox;
  totalAttempts: number;
  correctStreak: number;
  lastSeen?: string;
  nextReview: string;
  tags: string[];
}

export interface AttemptRecord {
  timestamp: string;
  word: string;
  score: 0 | 1 | 2;
  heardText?: string;
  note?: string;
}

export interface MinimalPair {
  key: string;
  wordA: string;
  wordB: string;
  focus: string;
  sentenceA: string;
  sentenceB: string;
}

export interface SentencePrompt {
  word: string;
  sentence: string;
}

export interface ReviewRequestOptions {
  limit?: number;
  includeNew?: boolean;
  focusTag?: string;
}

export interface ReviewItem extends WordEntry {
  due: boolean;
}

export type Score = AttemptRecord["score"];

export interface UpdateWordResult {
  updated: WordEntry;
  reviewIntervalDays: number;
}

export interface PersistenceAdapter {
  getWords(): Promise<WordEntry[]>;
  saveWords(words: WordEntry[]): Promise<void>;
  appendAttempt(record: AttemptRecord): Promise<void>;
  getAttempts(): Promise<AttemptRecord[]>;
  getPairs(): Promise<MinimalPair[]>;
  getSentences(): Promise<SentencePrompt[]>;
}
