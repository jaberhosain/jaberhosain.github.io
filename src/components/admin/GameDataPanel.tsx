import React, { useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Users,
  Gamepad2,
  FileSpreadsheet,
  RefreshCw,
  ExternalLink,
  Search,
  Trash2,
  CheckCircle2,
  Clock,
  Download,
  Plus,
  Link2,
  AlertCircle,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { usePortfolio } from '../../context/PortfolioContext';
import { db } from '../../lib/firebase';
import { GameSessionRecord, GameSheetConfig } from '../../types/portfolio';
import {
  subscribeToGameSessions,
  fetchGameSessions,
  deleteGameSession,
  markSessionsSynced
} from '../../lib/gameSessionsService';
import {
  connectGoogleSheets,
  getCachedSheetsToken,
  createGameDataGoogleSheet,
  inspectGoogleSpreadsheet,
  syncGameSessionsToGoogleSheet,
  extractSpreadsheetId
} from '../../lib/googleSheetsWorkspace';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface GameDataPanelProps {
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

const TOPIC_LABELS: Record<GameSessionRecord['topic'], string> = {
  all: 'Full Quiz',
  purpose: 'Why Editing & Uses',
  visual_color: 'Visual & Color',
  sound: 'Sound Design'
};

export const GameDataPanel: React.FC<GameDataPanelProps> = ({ onToast }) => {
  const { draftPortfolio, updateDraft, isAdmin } = usePortfolio();

  const [sessions, setSessions] = useState<GameSessionRecord[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [topicFilter, setTopicFilter] = useState<'all_filter' | GameSessionRecord['topic']>('all_filter');

  // Google Sheets OAuth & Sync states (access token kept in memory ONLY)
  const [sheetsToken, setSheetsToken] = useState<string | null>(() => getCachedSheetsToken());
  const [connectingSheets, setConnectingSheets] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetStatusMsg, setSheetStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [existingSheetInput, setExistingSheetInput] = useState('');
  const [showLinkExisting, setShowLinkExisting] = useState(false);

  // Explicit confirmation modal for any Google Sheets write/mutation or row deletion
  const [pendingAction, setPendingAction] = useState<{
    kind: 'create_sheet' | 'sync_sheet' | 'delete_session';
    title: string;
    message: string;
    confirmLabel: string;
    sessionId?: string;
    playerName?: string;
  } | null>(null);

  const sheetConfig = draftPortfolio.gameSheetConfig;

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setSheetStatusMsg({ type: type === 'success' ? 'ok' : 'err', text: msg });
    if (onToast) onToast(msg, type);
  };

  // Real-time Firestore subscription to gameSessions (only when admin is signed in)
  useEffect(() => {
    if (!isAdmin) return;
    setLoadingSessions(true);
    const unsub = subscribeToGameSessions(
      (records) => {
        setSessions(records);
        setLoadingSessions(false);
      },
      (err) => {
        console.warn('[GameDataPanel] Snapshot error:', err);
        setLoadingSessions(false);
      }
    );
    return () => unsub();
  }, [isAdmin]);

  const handleManualRefresh = async () => {
    setLoadingSessions(true);
    try {
      const fresh = await fetchGameSessions();
      setSessions(fresh);
      notify(`Refreshed ${fresh.length} game records.`);
    } catch (err: any) {
      notify(err?.message || 'Failed to refresh game data.', 'error');
    } finally {
      setLoadingSessions(false);
    }
  };

  const persistGameSheetConfig = async (nextConfig: GameSheetConfig) => {
    const updatedAt = new Date().toISOString();
    updateDraft((prev) => ({
      ...prev,
      gameSheetConfig: nextConfig,
      updatedAt
    }));
    // Persist ONLY gameSheetConfig (merge: true) so unpublished draft edits are never accidentally published live
    try {
      await Promise.all([
        setDoc(doc(db, 'portfolio', 'draft'), { gameSheetConfig: nextConfig, updatedAt }, { merge: true }),
        setDoc(doc(db, 'portfolio', 'published'), { gameSheetConfig: nextConfig, updatedAt }, { merge: true })
      ]);
    } catch (err) {
      console.warn('[GameDataPanel] Sheet config Firestore persist note:', err);
    }
  };

  const handleConnectGoogleSheets = async () => {
    setConnectingSheets(true);
    setSheetStatusMsg(null);
    try {
      const { accessToken } = await connectGoogleSheets();
      setSheetsToken(accessToken);
      notify('Google Sheets connected! You can now create or sync your Game Data spreadsheet.');
    } catch (err: any) {
      notify(err?.message || 'Google Sheets sign-in was cancelled or failed.', 'error');
    } finally {
      setConnectingSheets(false);
    }
  };

  const ensureToken = async (): Promise<string | null> => {
    const existing = sheetsToken || getCachedSheetsToken();
    if (existing) return existing;
    setSheetStatusMsg({
      type: 'err',
      text: 'Please click "Sign in with Google" first to grant Google Sheets permission.'
    });
    return null;
  };

  const executeCreateSheet = async () => {
    const token = await ensureToken();
    if (!token) return;
    setSheetBusy(true);
    setSheetStatusMsg(null);
    try {
      const created = await createGameDataGoogleSheet(sessions, token);
      const syncedAt = new Date().toISOString();
      if (sessions.length > 0) {
        await markSessionsSynced(
          sessions.map((s) => s.id),
          syncedAt
        );
      }
      await persistGameSheetConfig({
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
        spreadsheetTitle: created.spreadsheetTitle,
        sheetName: created.sheetName,
        lastSyncedAt: syncedAt
      });
      notify(
        `Google Sheet "${created.spreadsheetTitle}" created with ${sessions.length} player record(s)!`
      );
    } catch (err: any) {
      if (String(err?.message || '').toLowerCase().includes('401')) {
        setSheetsToken(null);
      }
      notify(err?.message || 'Could not create Google Sheet.', 'error');
    } finally {
      setSheetBusy(false);
    }
  };

  const executeSyncToSheet = async () => {
    if (!sheetConfig?.spreadsheetId) return;
    const token = await ensureToken();
    if (!token) return;
    setSheetBusy(true);
    setSheetStatusMsg(null);
    try {
      const result = await syncGameSessionsToGoogleSheet(
        sheetConfig.spreadsheetId,
        sessions,
        token,
        sheetConfig.sheetName
      );
      if (sessions.length > 0) {
        await markSessionsSynced(
          sessions.map((s) => s.id),
          result.syncedAt
        );
      }
      await persistGameSheetConfig({
        spreadsheetId: sheetConfig.spreadsheetId,
        spreadsheetUrl: result.spreadsheetUrl,
        spreadsheetTitle: result.spreadsheetTitle,
        sheetName: result.sheetName,
        lastSyncedAt: result.syncedAt
      });
      notify(
        `Synced ${result.syncedCount} player record(s) to "${result.spreadsheetTitle}" (${result.sheetName})!`
      );
    } catch (err: any) {
      if (String(err?.message || '').toLowerCase().includes('401')) {
        setSheetsToken(null);
      }
      notify(err?.message || 'Google Sheet sync failed.', 'error');
    } finally {
      setSheetBusy(false);
    }
  };

  const handleConnectExistingSheet = async () => {
    const id = extractSpreadsheetId(existingSheetInput);
    if (!id) {
      notify('Please paste a valid Google Sheet URL or Spreadsheet ID.', 'error');
      return;
    }
    const token = await ensureToken();
    if (!token) return;
    setSheetBusy(true);
    setSheetStatusMsg(null);
    try {
      const meta = await inspectGoogleSpreadsheet(id, token);
      await persistGameSheetConfig({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: meta.spreadsheetUrl,
        spreadsheetTitle: meta.spreadsheetTitle,
        sheetName: meta.sheetName
      });
      setExistingSheetInput('');
      setShowLinkExisting(false);
      notify(`Connected existing sheet "${meta.spreadsheetTitle}" (Tab: ${meta.sheetName}).`);
    } catch (err: any) {
      notify(err?.message || 'Could not inspect that spreadsheet.', 'error');
    } finally {
      setSheetBusy(false);
    }
  };

  const executeDeleteSession = async (sessionId: string) => {
    try {
      await deleteGameSession(sessionId);
      notify('Player session deleted.');
    } catch (err: any) {
      notify(err?.message || 'Failed to delete session.', 'error');
    }
  };

  const sanitizeCsvCell = (val: string) => {
    const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Player Name',
      'Score',
      'Total Questions',
      'Accuracy (%)',
      'Rank',
      'Topic',
      'Duration (s)',
      'Language',
      'Played At'
    ];
    const rows = sessions.map((s, idx) => [
      idx + 1,
      sanitizeCsvCell(s.playerName || ''),
      s.score,
      s.totalQuestions,
      `${s.percentage}%`,
      sanitizeCsvCell(s.rankLabel || ''),
      sanitizeCsvCell(TOPIC_LABELS[s.topic] || s.topic),
      s.durationSeconds,
      s.language,
      sanitizeCsvCell(s.playedAt || '')
    ]);
    // Prefix UTF-8 BOM so Bengali player names render cleanly in Excel
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `game-players-data-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Analytics metrics
  const stats = useMemo(() => {
    const totalPlays = sessions.length;
    const uniquePlayers = new Set(
      sessions.map((s) => s.playerName.trim().toLowerCase())
    ).size;
    const avgPct =
      totalPlays > 0
        ? Math.round(
            sessions.reduce((acc, s) => acc + (s.percentage || 0), 0) / totalPlays
          )
        : 0;
    const topSession = sessions.reduce<GameSessionRecord | null>((best, curr) => {
      if (!best) return curr;
      if (curr.percentage > best.percentage) return curr;
      if (curr.percentage === best.percentage && curr.score > best.score) return curr;
      return best;
    }, null);
    const unsyncedCount = sessions.filter((s) => !s.syncedToSheet).length;

    return { totalPlays, uniquePlayers, avgPct, topSession, unsyncedCount };
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (topicFilter !== 'all_filter' && s.topic !== topicFilter) return false;
      if (q && !s.playerName.toLowerCase().includes(q) && !s.rankLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sessions, searchQuery, topicFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E4583B] block">
            Game Analytics &amp; Google Sheets
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-1 flex items-center gap-2.5">
            <Gamepad2 className="w-6 h-6 text-[#E4583B]" />
            <span>Game Players Data &amp; Google Sheet</span>
          </h2>
          <p className="text-xs text-white/55 mt-1">
            View every player who played your quiz, track scores &amp; timestamps, and create or sync your live Google Sheet directly from here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={sessions.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={loadingSessions}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-white/55 mb-1.5">
            <span>Total Game Plays</span>
            <Gamepad2 className="w-4 h-4 text-[#E4583B]" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">{stats.totalPlays}</div>
          <div className="text-[11px] text-white/45 mt-1">
            {stats.unsyncedCount > 0
              ? `${stats.unsyncedCount} new not synced yet`
              : 'All synced'}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-white/55 mb-1.5">
            <span>Unique Players</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">{stats.uniquePlayers}</div>
          <div className="text-[11px] text-white/45 mt-1">Distinct player names</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-white/55 mb-1.5">
            <span>Average Score</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white tabular-nums">{stats.avgPct}%</div>
          <div className="text-[11px] text-white/45 mt-1">Across all rounds</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-white/55 mb-1.5">
            <span>Top Performer</span>
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-base font-bold text-white truncate">
            {stats.topSession ? stats.topSession.playerName : '—'}
          </div>
          <div className="text-[11px] text-amber-300 mt-1 tabular-nums">
            {stats.topSession
              ? `${stats.topSession.score}/${stats.topSession.totalQuestions} (${stats.topSession.percentage}%)`
              : 'No plays yet'}
          </div>
        </div>
      </div>

      {/* GOOGLE SHEETS WORKSPACE CONTROL CARD */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-[#0F1B15] via-[#11141B] to-[#111319] border border-emerald-500/25 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Google Sheets — Live Game Data Sheet</span>
                {sheetsToken && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <ShieldCheck className="w-3 h-3" />
                    Connected
                  </span>
                )}
              </h3>
              <p className="text-xs text-white/60 mt-0.5 leading-relaxed">
                Create a dedicated Google Sheet directly in your Google account or sync all players&apos; names, scores, topics, and play timestamps with one click.
              </p>
            </div>
          </div>

          {/* Official Sign in with Google button if token not yet active in memory */}
          {!sheetsToken && (
            <button
              type="button"
              onClick={handleConnectGoogleSheets}
              disabled={connectingSheets}
              className="inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-100 text-[#1F1F1F] font-medium text-sm border border-[#747775]/40 shadow-sm transition-all cursor-pointer shrink-0 disabled:opacity-60"
            >
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 shrink-0"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{connectingSheets ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>

        {/* Connected Spreadsheet Details or Creation Actions */}
        {sheetConfig?.spreadsheetId ? (
          <div className="p-4 rounded-xl bg-black/35 border border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {sheetConfig.spreadsheetTitle || 'Game Players Google Sheet'}
                </span>
              </div>
              <div className="text-[11px] text-white/55 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                <span>Tab: {sheetConfig.sheetName || 'Game Players'}</span>
                {sheetConfig.lastSyncedAt && (
                  <span>
                    Last Synced:{' '}
                    {new Date(sheetConfig.lastSyncedAt).toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={sheetConfig.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-semibold text-white transition-colors"
              >
                <span>Open Google Sheet</span>
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
              </a>

              <button
                type="button"
                disabled={sheetBusy}
                onClick={() => {
                  if (!sheetsToken) {
                    handleConnectGoogleSheets();
                    return;
                  }
                  setPendingAction({
                    kind: 'sync_sheet',
                    title: 'Sync Game Data to Google Sheet?',
                    message: `This will update "${sheetConfig.spreadsheetTitle || 'Game Data Sheet'}" (Tab: ${sheetConfig.sheetName || 'Game Players'}) with ${sessions.length} player record(s) from your database.`,
                    confirmLabel: `Sync ${sessions.length} Record(s)`
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {sheetBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>
                  {sheetsToken
                    ? `Sync Now (${sessions.length})`
                    : 'Connect & Sync Sheet'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowLinkExisting((v) => !v)}
                className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-white/75 cursor-pointer"
              >
                Change Sheet
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={sheetBusy}
              onClick={() => {
                if (!sheetsToken) {
                  handleConnectGoogleSheets();
                  return;
                }
                setPendingAction({
                  kind: 'create_sheet',
                  title: 'Create New Game Data Google Sheet?',
                  message: `This will create a new Google Spreadsheet named "MD. Jaber Hosain — Game Players & Quiz Data" in your Google account and populate it with ${sessions.length} player record(s).`,
                  confirmLabel: 'Create Google Sheet'
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {sheetBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>
                {sheetsToken
                  ? 'Create Game Data Google Sheet'
                  : 'Connect Google to Create Sheet'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowLinkExisting((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white/80 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Link Existing Google Sheet</span>
            </button>
          </div>
        )}

        {/* Link Existing Spreadsheet Input */}
        {showLinkExisting && (
          <div className="p-4 rounded-xl bg-black/35 border border-white/[0.08] flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={existingSheetInput}
              onChange={(e) => setExistingSheetInput(e.target.value)}
              placeholder="Paste Google Sheet URL or Spreadsheet ID..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs text-white placeholder-white/40 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="button"
              disabled={sheetBusy}
              onClick={handleConnectExistingSheet}
              className="px-4 py-2 rounded-xl bg-white text-[#0A0A0C] hover:bg-white/90 text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
            >
              Connect Sheet
            </button>
          </div>
        )}

        {sheetStatusMsg && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              sheetStatusMsg.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
            }`}
          >
            {sheetStatusMsg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{sheetStatusMsg.text}</span>
          </div>
        )}
      </div>

      {/* PLAYERS DATA TABLE & FILTER BAR */}
      <div className="rounded-2xl bg-[#111319] border border-white/[0.08] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search player name or rank..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.1] text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#E4583B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all_filter', label: 'All Plays' },
                { id: 'all', label: 'Full Quiz' },
                { id: 'purpose', label: 'Why Editing' },
                { id: 'visual_color', label: 'Visual & Color' },
                { id: 'sound', label: 'Sound' }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTopicFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  topicFilter === f.id
                    ? 'bg-[#E4583B] text-white'
                    : 'bg-white/[0.05] text-white/65 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {loadingSessions ? (
          <div className="p-12 text-center text-xs text-white/55 flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#E4583B]" />
            <span>Loading players &amp; game data...</span>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Gamepad2 className="w-8 h-8 text-white/25 mx-auto" />
            <p className="text-sm font-medium text-white/75">
              {sessions.length === 0
                ? 'No game players recorded yet'
                : 'No players match your search filter'}
            </p>
            <p className="text-xs text-white/45 max-w-md mx-auto">
              Whenever any visitor enters their name and completes the MCQ quiz on your site, their name, score, rank, and play time will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[11px] font-mono uppercase tracking-wider text-white/50">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Player Name</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Topic</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Played At</th>
                  <th className="py-3 px-4">Sheet</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filteredSessions.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-white/45 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{s.playerName}</div>
                      <div className="text-[11px] text-white/45">{s.rankLabel}</div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      <span className="font-bold text-white">
                        {s.score}/{s.totalQuestions}
                      </span>
                      <span
                        className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          s.percentage >= 80
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : s.percentage >= 50
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {s.percentage}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-white/75">
                      {TOPIC_LABELS[s.topic] || s.topic}
                    </td>
                    <td className="py-3.5 px-4 text-white/60 tabular-nums whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-white/40" />
                        {s.durationSeconds}s
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-white/55 whitespace-nowrap tabular-nums">
                      {new Date(s.playedAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      {s.syncedToSheet ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300">
                          Synced
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/[0.07] text-white/55">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAction({
                            kind: 'delete_session',
                            title: 'Delete Player Record?',
                            message: `Remove "${s.playerName}" (${s.score}/${s.totalQuestions}) from the game data log?`,
                            confirmLabel: 'Delete Record',
                            sessionId: s.id,
                            playerName: s.playerName
                          })
                        }
                        className="p-1.5 rounded-lg text-white/45 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="Delete player record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Deleting Player Records */}
      <ConfirmDeleteModal
        isOpen={pendingAction?.kind === 'delete_session'}
        title={pendingAction?.title || 'Delete Player Record?'}
        itemName={pendingAction?.playerName}
        message={pendingAction?.message}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          if (action?.kind === 'delete_session' && action.sessionId) {
            executeDeleteSession(action.sessionId);
          }
        }}
      />

      {/* Explicit Confirmation Modal for Google Sheets Write/Create Actions */}
      {pendingAction && pendingAction.kind !== 'delete_session' && (
        <div
          onClick={() => setPendingAction(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-[#13161E] border border-white/[0.12] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">
                  {pendingAction.title}
                </h3>
                <p className="text-xs text-white/65 leading-relaxed">
                  {pendingAction.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = pendingAction;
                  setPendingAction(null);
                  if (action.kind === 'create_sheet') {
                    executeCreateSheet();
                  } else if (action.kind === 'sync_sheet') {
                    executeSyncToSheet();
                  }
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {pendingAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
