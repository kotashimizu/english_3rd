import {
  AttemptRecord,
  MinimalPair,
  PersistenceAdapter,
  SentencePrompt,
  WordEntry,
} from "./types";
import {
  initialAttempts,
  initialWords,
  minimalPairs,
  sentencePrompts,
} from "./mock-data";

interface MockDbShape {
  words: WordEntry[];
  attempts: AttemptRecord[];
  pairs: MinimalPair[];
  sentences: SentencePrompt[];
}

declare global {
  var __mockDb: MockDbShape | undefined;
}

const ensureDb = (): MockDbShape => {
  if (!globalThis.__mockDb) {
    globalThis.__mockDb = {
      words: [...initialWords],
      attempts: [...initialAttempts],
      pairs: [...minimalPairs],
      sentences: [...sentencePrompts],
    };
  }
  return globalThis.__mockDb;
};

const persist = () => {
  const db = ensureDb();
  return {
    async getWords() {
      return [...db.words];
    },
    async saveWords(words: WordEntry[]) {
      db.words = words.map((word) => ({ ...word }));
    },
    async appendAttempt(record: AttemptRecord) {
      db.attempts = [...db.attempts, { ...record }];
    },
    async getAttempts() {
      return [...db.attempts];
    },
    async getPairs() {
      return [...db.pairs];
    },
    async getSentences() {
      return [...db.sentences];
    },
  } satisfies PersistenceAdapter;
};

export const mockPersistence = persist();
