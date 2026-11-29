import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { GameSessionRecord } from '../types/portfolio';

const COLLECTION_NAME = 'gameSessions';
const LOCAL_MIRROR_KEY = 'jaber_portfolio_game_sessions_v1';

function readLocalSessions(): GameSessionRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_MIRROR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GameSessionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(records: GameSessionRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_MIRROR_KEY, JSON.stringify(records.slice(0, 300)));
  } catch {
    // ignore storage quota errors
  }
}

function mergeSessionLists(
  primary: GameSessionRecord[],
  secondary: GameSessionRecord[]
): GameSessionRecord[] {
  const map = new Map<string, GameSessionRecord>();
  for (const item of secondary) {
    map.set(item.id, item);
  }
  for (const item of primary) {
    const existing = map.get(item.id);
    map.set(item.id, existing ? { ...existing, ...item } : item);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime()
  );
}

export interface SaveGameSessionInput {
  playerName: string;
  topic: 'all' | 'purpose' | 'visual_color' | 'sound';
  score: number;
  totalQuestions: number;
  percentage: number;
  rankLabel: string;
  durationSeconds: number;
  language: 'en' | 'bn' | 'ar';
  questionIds?: string[];
}

/**
 * Sanitizes and saves a completed quiz/game session to Firestore `gameSessions/{sessionId}`
 * (and mirrors locally as a resilient fallback).
 * Matches `firebase-blueprint.json` and `firestore.rules` boundaries verbatim.
 */
export async function saveGameSession(input: SaveGameSessionInput): Promise<GameSessionRecord> {
  const sessionId = `gs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanName = input.playerName.trim().replace(/\s+/g, ' ').slice(0, 80);
  const safeName = cleanName.length >= 2 ? cleanName : 'Guest Player';
  const safeTotal = Math.max(1, Math.min(50, Math.round(input.totalQuestions)));
  const safeScore = Math.max(0, Math.min(safeTotal, Math.round(input.score)));
  const safePct = Math.max(0, Math.min(100, Math.round(input.percentage)));
  const safeDuration = Math.max(0, Math.min(7200, Math.round(input.durationSeconds)));
  const safeRank = (input.rankLabel || 'Creative Learner').trim().slice(0, 120) || 'Creative Learner';
  const safeTopic: GameSessionRecord['topic'] =
    input.topic === 'purpose' || input.topic === 'visual_color' || input.topic === 'sound'
      ? input.topic
      : 'all';
  const safeLang: GameSessionRecord['language'] =
    input.language === 'bn' || input.language === 'ar' ? input.language : 'en';
  const playedAt = new Date().toISOString();
  const questionIdsStr = (input.questionIds || []).join(',').slice(0, 400);

  const payload = {
    playerName: safeName,
    topic: safeTopic,
    score: safeScore,
    totalQuestions: safeTotal,
    percentage: safePct,
    rankLabel: safeRank,
    durationSeconds: safeDuration,
    language: safeLang,
    playedAt,
    ...(questionIdsStr ? { questionIds: questionIdsStr } : {}),
    syncedToSheet: false
  };

  const record: GameSessionRecord = { id: sessionId, ...payload };

  // Mirror locally immediately so the admin panel always sees recent plays
  const localExisting = readLocalSessions();
  writeLocalSessions(mergeSessionLists([record], localExisting));

  try {
    await setDoc(doc(db, COLLECTION_NAME, sessionId), payload);
    return record;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${sessionId}`);
    } catch {
      // Cloud write logged; local mirror preserves the record
    }
    return record;
  }
}

/**
 * Fetches recent game sessions (Admin only) merged with any locally mirrored records.
 */
export async function fetchGameSessions(maxItems = 300): Promise<GameSessionRecord[]> {
  const localRecords = readLocalSessions();
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('playedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    const cloudRecords = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<GameSessionRecord, 'id'>)
    }));
    const merged = mergeSessionLists(cloudRecords, localRecords).slice(0, maxItems);
    writeLocalSessions(merged);
    return merged;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
    } catch {
      // Fallback to local mirror if Firestore is temporarily unreachable
    }
    return localRecords;
  }
}

/**
 * Subscribes to live game sessions stream in Firestore (Admin only),
 * merging with locally mirrored plays for instant resilience.
 */
export function subscribeToGameSessions(
  onData: (sessions: GameSessionRecord[]) => void,
  onError?: (err: Error) => void,
  maxItems = 300
): () => void {
  const initialLocal = readLocalSessions();
  if (initialLocal.length > 0) {
    onData(initialLocal);
  }

  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('playedAt', 'desc'),
    limit(maxItems)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cloudRecords = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GameSessionRecord, 'id'>)
      }));
      const merged = mergeSessionLists(cloudRecords, readLocalSessions()).slice(0, maxItems);
      writeLocalSessions(merged);
      onData(merged);
    },
    (error) => {
      const localFallback = readLocalSessions();
      onData(localFallback);
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error && localFallback.length === 0) {
          onError(wrapped);
        }
      }
    }
  );
}

/**
 * Marks a batch of game sessions as synced to Google Sheets (Admin only).
 */
export async function markSessionsSynced(sessionIds: string[], syncedAtIso: string): Promise<void> {
  const idSet = new Set(sessionIds);
  const updatedLocal = readLocalSessions().map((item) =>
    idSet.has(item.id) ? { ...item, syncedToSheet: true, syncedAt: syncedAtIso } : item
  );
  writeLocalSessions(updatedLocal);

  await Promise.all(
    sessionIds.map(async (id) => {
      try {
        await updateDoc(doc(db, COLLECTION_NAME, id), {
          syncedToSheet: true,
          syncedAt: syncedAtIso
        });
      } catch (error) {
        console.warn(`[gameSessions] Sync flag update note for ${id}:`, error);
      }
    })
  );
}

/**
 * Deletes a single game session record (Admin only).
 */
export async function deleteGameSession(sessionId: string): Promise<void> {
  const filteredLocal = readLocalSessions().filter((item) => item.id !== sessionId);
  writeLocalSessions(filteredLocal);

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, sessionId));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${sessionId}`);
    } catch {
      // Deleted from local mirror; cloud deletion error logged
    }
  }
}
