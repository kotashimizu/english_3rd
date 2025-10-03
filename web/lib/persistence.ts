import { loadGoogleSheetsConfig } from "./env";
import { createGoogleSheetsPersistence } from "./google-sheets";
import { mockPersistence } from "./mock-db";
import type { PersistenceAdapter } from "./types";

let adapterPromise: Promise<PersistenceAdapter> | null = null;

const initAdapter = async (): Promise<PersistenceAdapter> => {
  const config = loadGoogleSheetsConfig();

  if (!config) {
    console.warn("Google Sheets 環境変数が未設定のため、モックデータを利用します。");
    return mockPersistence;
  }

  try {
    return await createGoogleSheetsPersistence();
  } catch (error) {
    console.error("Google Sheets への接続に失敗したため、モックデータにフォールバックします。", error);
    return mockPersistence;
  }
};

export const getPersistenceAdapter = async (): Promise<PersistenceAdapter> => {
  if (!adapterPromise) {
    adapterPromise = initAdapter();
  }
  return adapterPromise;
};

export const resetPersistenceForTesting = () => {
  adapterPromise = null;
};
