import { AttemptRecord, MinimalPair, SentencePrompt, WordEntry } from "./types";

const todayIso = () => new Date().toISOString();
const dateDaysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
};

const baseWords: Array<{ word: string; tags: string[] }> = [
  { word: "cat", tags: ["animals", "/æ/"] },
  { word: "dog", tags: ["animals", "/ɒ/"] },
  { word: "lion", tags: ["animals"] },
  { word: "bird", tags: ["animals", "/ɜː/"] },
  { word: "fish", tags: ["animals", "short-i"] },
  { word: "apple", tags: ["food", "/æ/"] },
  { word: "banana", tags: ["food"] },
  { word: "rice", tags: ["food", "/aɪ/"] },
  { word: "milk", tags: ["food", "/ɪ/"] },
  { word: "pizza", tags: ["food"] },
  { word: "book", tags: ["school", "/ʊ/"] },
  { word: "desk", tags: ["school"] },
  { word: "pen", tags: ["school"] },
  { word: "teacher", tags: ["school"] },
  { word: "school", tags: ["school", "/skuːl/"] },
  { word: "red", tags: ["colors"] },
  { word: "blue", tags: ["colors", "/uː/"] },
  { word: "green", tags: ["colors", "/iː/"] },
  { word: "black", tags: ["colors", "/æ/"] },
  { word: "white", tags: ["colors", "/aɪ/"] },
];

export const initialWords: WordEntry[] = baseWords.map((entry, index) => ({
  word: entry.word,
  box: (index % 3 === 0 ? 2 : 1) as WordEntry["box"],
  totalAttempts: 0,
  correctStreak: 0,
  lastSeen: undefined,
  nextReview: dateDaysFromNow(index % 3 === 0 ? 1 : 0),
  tags: entry.tags,
}));

export const initialAttempts: AttemptRecord[] = [];

export const minimalPairs: MinimalPair[] = [
  {
    key: "l_r_01",
    wordA: "light",
    wordB: "right",
    focus: "/l/ vs /r/",
    sentenceA: "The light is on.",
    sentenceB: "Turn right now.",
  },
  {
    key: "b_v_01",
    wordA: "berry",
    wordB: "very",
    focus: "/b/ vs /v/",
    sentenceA: "The berry is sweet.",
    sentenceB: "It is very good.",
  },
  {
    key: "short_long_i_01",
    wordA: "ship",
    wordB: "sheep",
    focus: "short i vs long ee",
    sentenceA: "The ship is big.",
    sentenceB: "The sheep is white.",
  },
];

export const sentencePrompts: SentencePrompt[] = [
  { word: "apple", sentence: "I like red apples." },
  { word: "dog", sentence: "The dog is big." },
  { word: "book", sentence: "Please read this book." },
  { word: "rice", sentence: "I eat rice today." },
  { word: "blue", sentence: "The sky is blue." },
];

export const MOCK_TIMESTAMP = todayIso();
