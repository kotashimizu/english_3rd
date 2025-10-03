import { google, sheets_v4 } from "googleapis";

import { loadGoogleSheetsConfig } from "./env";
import {
  AttemptRecord,
  MinimalPair,
  PersistenceAdapter,
  SentencePrompt,
  WordEntry,
} from "./types";

const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const WORDS_RANGE = "words!A:G";
const ATTEMPTS_RANGE = "attempts!A:E";
const PAIRS_RANGE = "pairs!A:F";
const SENTENCES_RANGE = "sentences!A:B";

const WORD_HEADERS = [
  "word",
  "box",
  "total_attempts",
  "correct_streak",
  "last_seen",
  "next_review",
  "tags",
];

const ATTEMPT_HEADERS = [
  "timestamp",
  "word",
  "score",
  "heard_text",
  "note",
];

// Google Sheets API からは null が来る可能性があるため、null/undefined の両方を許容
const asString = (value: string | null | undefined): string => (value ?? "").trim();
const parseNumber = (value: string | null | undefined, fallback = 0): number => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseTags = (value: string | null | undefined): string[] =>
  asString(value)
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

const serializeTags = (tags: string[]) => tags.join(", ");

const toWordEntry = (row: (string | null | undefined)[]): WordEntry | null => {
  const [word, boxStr, totalAttempts, streak, lastSeen, nextReview, tags] = row;
  if (!word) return null;

  return {
    word,
    box: Math.min(Math.max(parseNumber(boxStr, 1), 1), 5) as WordEntry["box"],
    totalAttempts: parseNumber(totalAttempts, 0),
    correctStreak: parseNumber(streak, 0),
    lastSeen: asString(lastSeen) || undefined,
    nextReview: asString(nextReview) || new Date().toISOString().split("T")[0],
    tags: parseTags(tags),
  };
};

const toAttemptRecord = (row: (string | null | undefined)[]): AttemptRecord | null => {
  const [timestamp, word, score, heardText, note] = row;
  if (!timestamp || !word || score === undefined || score === null) return null;

  const numericScore = Number.parseInt(`${score}`, 10);
  if (![0, 1, 2].includes(numericScore)) return null;

  return {
    timestamp,
    word,
    score: numericScore as AttemptRecord["score"],
    heardText: asString(heardText) || undefined,
    note: asString(note) || undefined,
  };
};

const toMinimalPair = (row: (string | null | undefined)[]): MinimalPair | null => {
  const [key, wordA, wordB, focus, sentenceA, sentenceB] = row;
  if (!key || !wordA || !wordB || !focus) return null;
  return {
    key,
    wordA,
    wordB,
    focus,
    sentenceA: asString(sentenceA) || "",
    sentenceB: asString(sentenceB) || "",
  };
};

const toSentencePrompt = (row: (string | null | undefined)[]): SentencePrompt | null => {
  const [word, sentence] = row;
  if (!word || !sentence) return null;
  return { word, sentence };
};

const ensureSheetsClient = async (): Promise<{ sheets: sheets_v4.Sheets; sheetId: string }> => {
  if (!cachedClient) {
    const config = loadGoogleSheetsConfig();
    if (!config) {
      throw new Error("Google Sheets config is not set");
    }

    const auth = new google.auth.JWT({
      email: config.clientEmail,
      key: config.privateKey,
      scopes: SCOPES,
    });

    const sheets = google.sheets({ version: "v4", auth });

    cachedClient = {
      sheets,
      sheetId: config.sheetId,
    };
  }

  return cachedClient;
};

type SheetsClientCache = {
  sheets: sheets_v4.Sheets;
  sheetId: string;
} | null;

let cachedClient: SheetsClientCache = null;

const valuesOrEmpty = (values: sheets_v4.Schema$ValueRange["values"]) => values ?? [];

const removeHeaders = (rows: sheets_v4.Schema$ValueRange["values"], expectedHeaders: string[]) => {
  const [headerRow, ...rest] = valuesOrEmpty(rows);
  if (!headerRow) return [];

  const headerMatches = expectedHeaders.every((header, index) => headerRow[index] === header);
  if (!headerMatches) {
    // When headers are missing or different, treat all rows as data rows
    return valuesOrEmpty(rows);
  }

  return rest;
};

const prepareWordRows = (words: WordEntry[]): string[][] => [
  WORD_HEADERS,
  ...words.map((word) => [
    word.word,
    String(word.box),
    String(word.totalAttempts),
    String(word.correctStreak),
    word.lastSeen ?? "",
    word.nextReview,
    serializeTags(word.tags),
  ]),
];

const prepareAttemptRow = (record: AttemptRecord): string[] => [
  record.timestamp,
  record.word,
  String(record.score),
  record.heardText ?? "",
  record.note ?? "",
];

export const createGoogleSheetsPersistence = async (): Promise<PersistenceAdapter> => {
  const { sheets, sheetId } = await ensureSheetsClient();

  return {
    async getWords() {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: sheetId,
        range: WORDS_RANGE,
      });

      const rows = removeHeaders(response.data.values, WORD_HEADERS);
      return rows
        .map((row) => toWordEntry(row ?? []))
        .filter((entry): entry is WordEntry => Boolean(entry));
    },

    async saveWords(words: WordEntry[]) {
      const values = prepareWordRows(words);

      await sheets.spreadsheets.values.clear({
        spreadsheetId: sheetId,
        range: WORDS_RANGE,
      });

      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: WORDS_RANGE,
        valueInputOption: "RAW",
        requestBody: { values },
      });
    },

    async appendAttempt(record: AttemptRecord) {
      const row = prepareAttemptRow(record);

      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: ATTEMPTS_RANGE,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [row] },
      });
    },

    async getAttempts() {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: sheetId,
        range: ATTEMPTS_RANGE,
      });

      const rows = removeHeaders(response.data.values, ATTEMPT_HEADERS);
      return rows
        .map((row) => toAttemptRecord(row ?? []))
        .filter((entry): entry is AttemptRecord => Boolean(entry));
    },

    async getPairs() {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: sheetId,
        range: PAIRS_RANGE,
      });

      const rows = removeHeaders(response.data.values, [
        "key",
        "word_a",
        "word_b",
        "focus",
        "sentence_a",
        "sentence_b",
      ]);

      return rows
        .map((row) => toMinimalPair(row ?? []))
        .filter((entry): entry is MinimalPair => Boolean(entry));
    },

    async getSentences() {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: sheetId,
        range: SENTENCES_RANGE,
      });

      const rows = removeHeaders(response.data.values, ["word", "sentence"]);
      return rows
        .map((row) => toSentencePrompt(row ?? []))
        .filter((entry): entry is SentencePrompt => Boolean(entry));
    },
  } satisfies PersistenceAdapter;
};
