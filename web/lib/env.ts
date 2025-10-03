const getEnv = (key: string): string | undefined => {
  const value = process.env[key];
  if (!value || value.trim().length === 0) return undefined;
  return value;
};

const normalizePrivateKey = (value: string) => value.replace(/\\n/g, "\n");

export interface GoogleSheetsConfig {
  clientEmail: string;
  privateKey: string;
  sheetId: string;
}

export const loadGoogleSheetsConfig = (): GoogleSheetsConfig | null => {
  const clientEmail = getEnv("GOOGLE_CLIENT_EMAIL");
  const privateKeyRaw = getEnv("GOOGLE_PRIVATE_KEY");
  const sheetId = getEnv("SHEET_ID");

  if (!clientEmail || !privateKeyRaw || !sheetId) {
    return null;
  }

  return {
    clientEmail,
    privateKey: normalizePrivateKey(privateKeyRaw),
    sheetId,
  };
};
