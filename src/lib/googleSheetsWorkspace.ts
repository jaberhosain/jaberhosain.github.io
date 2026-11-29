import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User
} from 'firebase/auth';
import { workspaceOAuthAuth } from './firebase';
import { GameSessionRecord } from '../types/portfolio';

export const WORKSPACE_SHEETS_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets'
];

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

// Strict in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedSheetsAccessToken: string | null = null;
let isConnectingSheets = false;

const sheetsProvider = new GoogleAuthProvider();
WORKSPACE_SHEETS_SCOPES.forEach((scope) => sheetsProvider.addScope(scope));
sheetsProvider.setCustomParameters({ prompt: 'consent' });

// Automatically clear in-memory token when user signs out
onAuthStateChanged(workspaceOAuthAuth, (user) => {
  if (!user && !isConnectingSheets) {
    cachedSheetsAccessToken = null;
  }
});

export function getCachedSheetsToken(): string | null {
  return cachedSheetsAccessToken;
}

export function clearCachedSheetsToken(): void {
  cachedSheetsAccessToken = null;
}

/**
 * Requests a Google Sheets OAuth access token via Firebase Auth popup.
 * Must be invoked directly from a button click.
 */
export async function connectGoogleSheets(): Promise<{
  user: User;
  accessToken: string;
}> {
  isConnectingSheets = true;
  try {
    const result = await signInWithPopup(workspaceOAuthAuth, sheetsProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Sheets access permission. Please try again.');
    }
    cachedSheetsAccessToken = credential.accessToken;
    return { user: result.user, accessToken: credential.accessToken };
  } finally {
    isConnectingSheets = false;
  }
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed.replace(/[^a-zA-Z0-9-_]/g, '');
}

function formatTopicName(topic: GameSessionRecord['topic']): string {
  switch (topic) {
    case 'purpose':
      return 'Why Editing & Uses';
    case 'visual_color':
      return 'Visuals & Color Grading';
    case 'sound':
      return 'Sound Design & Audio';
    default:
      return 'Full Quiz (All Topics)';
  }
}

function formatReadableDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

const SHEET_HEADER_ROW = [
  'No.',
  'Player Name',
  'Score',
  'Total Questions',
  'Accuracy (%)',
  'Skill Rank',
  'Quiz Topic',
  'Duration (sec)',
  'Language',
  'Played At',
  'Session ID'
];

function safeSheetText(value: string): string {
  const clean = String(value ?? '').trim();
  return /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
}

function buildSheetRows(sessions: GameSessionRecord[]): (string | number)[][] {
  const ordered = [...sessions].sort(
    (a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime()
  );
  return [
    SHEET_HEADER_ROW,
    ...ordered.map((s, idx) => [
      idx + 1,
      safeSheetText(s.playerName),
      s.score,
      s.totalQuestions,
      `${s.percentage}%`,
      safeSheetText(s.rankLabel),
      formatTopicName(s.topic),
      s.durationSeconds,
      s.language.toUpperCase(),
      formatReadableDate(s.playedAt),
      s.id
    ])
  ];
}

function quoteSheetTab(tabName: string): string {
  const escaped = tabName.replace(/'/g, "''");
  return `'${escaped}'`;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetName: string;
  sheetNames: string[];
  sheetId: number;
}

/**
 * Fetches spreadsheet metadata to resolve actual tab titles (never hardcoding "Sheet1").
 */
export async function inspectGoogleSpreadsheet(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const res = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title))`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401) {
      cachedSheetsAccessToken = null;
    }
    throw new Error(data?.error?.message || `Failed to read spreadsheet (${res.status})`);
  }

  const sheetsList: { properties?: { sheetId?: number; title?: string } }[] = Array.isArray(data.sheets)
    ? data.sheets
    : [];
  const sheetNames = sheetsList
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));
  const firstSheet = sheetsList[0]?.properties;
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    spreadsheetTitle: data.properties?.title || 'Game Data Sheet',
    sheetName: firstSheet?.title || 'Game Players',
    sheetNames: sheetNames.length > 0 ? sheetNames : [firstSheet?.title || 'Game Players'],
    sheetId: typeof firstSheet?.sheetId === 'number' ? firstSheet.sheetId : 0
  };
}

/**
 * Creates a brand-new formatted Google Sheet for Game Players & Quiz Data,
 * writes the header + all existing player sessions, and freezes/styles the header row.
 */
export async function createGameDataGoogleSheet(
  sessions: GameSessionRecord[],
  accessToken: string,
  title = 'MD. Jaber Hosain — Game Players & Quiz Data'
): Promise<SpreadsheetMetadata> {
  const targetSheetName = 'Game Players';
  const createRes = await fetch(SHEETS_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: targetSheetName,
            gridProperties: {
              frozenRowCount: 1
            }
          }
        }
      ]
    })
  });

  const created = await createRes.json();
  if (!createRes.ok) {
    if (createRes.status === 401) {
      cachedSheetsAccessToken = null;
    }
    throw new Error(created?.error?.message || `Could not create Google Sheet (${createRes.status})`);
  }

  const spreadsheetId: string = created.spreadsheetId;
  const spreadsheetUrl: string =
    created.spreadsheetUrl ||
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  const sheetId: number = created.sheets?.[0]?.properties?.sheetId ?? 0;

  // Populate header + current sessions
  const values = buildSheetRows(sessions);
  const range = `${quoteSheetTab(targetSheetName)}!A1:K${values.length}`;

  const writeRes = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values
      })
    }
  );
  if (!writeRes.ok) {
    if (writeRes.status === 401) {
      cachedSheetsAccessToken = null;
    }
    const errBody = await writeRes.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Sheet created, but writing initial rows failed.');
  }

  // Apply crisp dark header styling & auto-resize columns
  await fetch(`${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: SHEET_HEADER_ROW.length
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.11, green: 0.12, blue: 0.15 },
                horizontalAlignment: 'LEFT',
                textFormat: {
                  foregroundColor: { red: 1, green: 1, blue: 1 },
                  bold: true,
                  fontSize: 10
                }
              }
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment)'
          }
        },
        {
          autoResizeDimensions: {
            dimensions: {
              sheetId,
              dimension: 'COLUMNS',
              startIndex: 0,
              endColumnIndex: SHEET_HEADER_ROW.length
            }
          }
        }
      ]
    })
  }).catch(() => {
    // Non-fatal formatting failure
  });

  return {
    spreadsheetId,
    spreadsheetUrl,
    spreadsheetTitle: created.properties?.title || title,
    sheetName: targetSheetName,
    sheetNames: [targetSheetName],
    sheetId
  };
}

/**
 * Syncs all Firestore game sessions cleanly into the connected Google Sheet.
 * Always resolves actual tab name from spreadsheet metadata first.
 */
export async function syncGameSessionsToGoogleSheet(
  spreadsheetId: string,
  sessions: GameSessionRecord[],
  accessToken: string,
  preferredTabName?: string
): Promise<{
  syncedCount: number;
  sheetName: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  syncedAt: string;
}> {
  const meta = await inspectGoogleSpreadsheet(spreadsheetId, accessToken);
  const tabName =
    preferredTabName && meta.sheetNames.includes(preferredTabName)
      ? preferredTabName
      : meta.sheetName;
  const quotedTab = quoteSheetTab(tabName);

  // Clear existing data range A:K before writing fresh deduplicated rows
  const clearRes = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${quotedTab}!A1:K1000`)}:clear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    }
  );
  if (!clearRes.ok) {
    if (clearRes.status === 401) {
      cachedSheetsAccessToken = null;
    }
    const errBody = await clearRes.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Failed to prepare sheet tab "${tabName}"`);
  }

  const values = buildSheetRows(sessions);
  const range = `${quotedTab}!A1:K${values.length}`;

  const updateRes = await fetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        range,
        majorDimension: 'ROWS',
        values
      })
    }
  );
  if (!updateRes.ok) {
    if (updateRes.status === 401) {
      cachedSheetsAccessToken = null;
    }
    const errBody = await updateRes.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Failed to write rows to Google Sheet.');
  }

  return {
    syncedCount: sessions.length,
    sheetName: tabName,
    spreadsheetTitle: meta.spreadsheetTitle,
    spreadsheetUrl: meta.spreadsheetUrl,
    syncedAt: new Date().toISOString()
  };
}
