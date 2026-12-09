import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Layers,
  List,
  Loader2,
  Mail,
  MessageSquarePlus,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  XCircle
} from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext';
import {
  ChatbotKnowledgeItem,
  ChatbotSettings,
  UnansweredQuestionRecord
} from '../../types/portfolio';
import {
  APPS_SCRIPT_BRIDGE_CODE,
  CORE_SYSTEM_PROMPT_RULES,
  DEFAULT_CHATBOT_KNOWLEDGE,
  buildBridgeSystemInstruction,
  buildVisitorReplyAction,
  callAppsScriptChatbotBridge,
  deleteUnansweredQuestionRecord,
  fetchUnansweredQuestions,
  getMergedChatbotKnowledge,
  isValidAppsScriptBridgeUrl,
  persistChatbotKnowledgeToFirestore,
  subscribeToUnansweredQuestions,
  updateUnansweredQuestionRecord
} from '../../lib/chatbotKnowledgeService';
import { buildPortfolioKnowledgeSummary } from '../../lib/portfolioAgentEngine';
import { JABER_CV_SYSTEM_DOCUMENT } from '../../data/jaberCvData';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface ChatbotAdminPanelProps {
  onToast?: (msg: string, type?: 'success' | 'error') => void;
}

type SubTab = 'questions' | 'knowledge' | 'bridge' | 'prompt';
type StatusFilter = 'pending' | 'answered' | 'dismissed' | 'all';
type QuestionViewMode = 'clustered' | 'list';

interface QuestionCluster {
  clusterKey: string;
  normalizedTopic: string;
  items: UnansweredQuestionRecord[];
  pendingCount: number;
  latestAskedAt: string;
}

export const ChatbotAdminPanel: React.FC<ChatbotAdminPanelProps> = ({ onToast }) => {
  const { draftPortfolio, updateDraft, isAdmin } = usePortfolio();

  const [subTab, setSubTab] = useState<SubTab>('questions');
  const [questions, setQuestions] = useState<UnansweredQuestionRecord[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending');
  const [viewMode, setViewMode] = useState<QuestionViewMode>('clustered');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline answer drafts keyed by question ID or cluster:<clusterKey>
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Knowledge base form states
  const [newKbCategory, setNewKbCategory] = useState('FAQ & Services');
  const [newKbQuestion, setNewKbQuestion] = useState('');
  const [newKbAnswer, setNewKbAnswer] = useState('');
  const [newKbTags, setNewKbTags] = useState('');
  const [editingKbId, setEditingKbId] = useState<string | null>(null);
  const [savingKb, setSavingKb] = useState(false);

  // Prompt & Apps Script Bridge settings state
  const [customInstructions, setCustomInstructions] = useState(
    draftPortfolio.chatbotSettings?.customInstructions || ''
  );
  const [autoLogUnanswered, setAutoLogUnanswered] = useState(
    draftPortfolio.chatbotSettings?.allowAutoLogUnanswered !== false
  );
  const [appsScriptBridgeUrl, setAppsScriptBridgeUrl] = useState(
    draftPortfolio.chatbotSettings?.appsScriptBridgeUrl || ''
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingBridge, setSavingBridge] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [testingBridge, setTestingBridge] = useState(false);
  const [bridgeTestResult, setBridgeTestResult] = useState<{
    ok: boolean;
    message: string;
    sampleReply?: string;
  } | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'question' | 'kb';
    id: string;
    label: string;
    record?: UnansweredQuestionRecord;
  } | null>(null);

  const knowledgeList = useMemo(
    () => getMergedChatbotKnowledge(draftPortfolio.chatbotKnowledge),
    [draftPortfolio.chatbotKnowledge]
  );

  const isBridgeConnected = isValidAppsScriptBridgeUrl(
    draftPortfolio.chatbotSettings?.appsScriptBridgeUrl
  );

  useEffect(() => {
    setCustomInstructions(draftPortfolio.chatbotSettings?.customInstructions || '');
    setAutoLogUnanswered(draftPortfolio.chatbotSettings?.allowAutoLogUnanswered !== false);
    setAppsScriptBridgeUrl(draftPortfolio.chatbotSettings?.appsScriptBridgeUrl || '');
  }, [draftPortfolio.chatbotSettings]);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    if (onToast) onToast(msg, type);
  };

  useEffect(() => {
    if (!isAdmin) return;
    setLoadingQuestions(true);
    const unsub = subscribeToUnansweredQuestions((items) => {
      setQuestions(items);
      setLoadingQuestions(false);
    });
    return () => unsub();
  }, [isAdmin]);

  const handleRefresh = async () => {
    setLoadingQuestions(true);
    try {
      const fresh = await fetchUnansweredQuestions();
      setQuestions(fresh);
      notify(`Synced ${fresh.length} chatbot question(s).`);
    } catch (err: any) {
      notify(err?.message || 'Could not refresh questions.', 'error');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let answered = 0;
    let dismissed = 0;
    for (const q of questions) {
      if (q.status === 'pending') pending++;
      else if (q.status === 'answered') answered++;
      else if (q.status === 'dismissed') dismissed++;
    }
    return { pending, answered, dismissed, total: questions.length };
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!qLower) return true;
      return (
        item.question.toLowerCase().includes(qLower) ||
        item.normalizedTopic.toLowerCase().includes(qLower) ||
        (item.visitorContact || '').toLowerCase().includes(qLower) ||
        (item.adminAnswer || '').toLowerCase().includes(qLower)
      );
    });
  }, [questions, statusFilter, searchQuery]);

  const clusters = useMemo<QuestionCluster[]>(() => {
    const map = new Map<string, QuestionCluster>();
    for (const item of filteredQuestions) {
      const key = item.clusterKey || 'general-inquiry';
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          clusterKey: key,
          normalizedTopic: item.normalizedTopic || 'General Inquiry',
          items: [item],
          pendingCount: item.status === 'pending' ? 1 : 0,
          latestAskedAt: item.askedAt
        });
      } else {
        existing.items.push(item);
        if (item.status === 'pending') existing.pendingCount++;
        if (new Date(item.askedAt).getTime() > new Date(existing.latestAskedAt).getTime()) {
          existing.latestAskedAt = item.askedAt;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.pendingCount !== a.pendingCount) return b.pendingCount - a.pendingCount;
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return new Date(b.latestAskedAt).getTime() - new Date(a.latestAskedAt).getTime();
    });
  }, [filteredQuestions]);

  const saveKnowledgeAndSync = async (
    nextList: ChatbotKnowledgeItem[],
    nextSettings?: ChatbotSettings
  ) => {
    const updatedAt = new Date().toISOString();
    updateDraft((prev) => ({
      ...prev,
      chatbotKnowledge: nextList,
      ...(nextSettings ? { chatbotSettings: nextSettings } : {}),
      updatedAt
    }));
    await persistChatbotKnowledgeToFirestore(nextList, nextSettings);
  };

  /**
   * Answers either a single pending question OR an entire cluster of similar pending
   * questions, saves it into the Knowledge Base, and syncs live immediately.
   */
  const handleTeachFromQuestions = async (
    targetItems: UnansweredQuestionRecord[],
    draftKey: string
  ) => {
    const answerText = (answerDrafts[draftKey] || '').trim();
    if (!answerText || targetItems.length === 0) {
      notify('Please write an answer before saving to Knowledge Base.', 'error');
      return;
    }

    setSavingKey(draftKey);
    try {
      const primary = targetItems[0];
      const nowIso = new Date().toISOString();
      const entryId = `kb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const category = (categoryDrafts[draftKey] || primary.normalizedTopic || 'Learned FAQ').trim();

      const tags = Array.from(
        new Set(
          targetItems
            .flatMap((it) =>
              `${it.question} ${it.normalizedTopic}`
                .toLowerCase()
                .replace(/[?!.,:;'"()\[\]{}]/g, ' ')
                .split(/\s+/)
            )
            .filter((w) => w.length >= 2)
        )
      ).slice(0, 16);

      const newEntry: ChatbotKnowledgeItem = {
        id: entryId,
        category,
        question: primary.question,
        answer: answerText,
        tags,
        language: primary.language,
        enabled: true,
        source: 'learned_from_question',
        linkedQuestionId: primary.id,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      const baseKb = getMergedChatbotKnowledge(draftPortfolio.chatbotKnowledge);
      const nextKb = [newEntry, ...baseKb];
      await saveKnowledgeAndSync(nextKb);

      const updatedRecords = await Promise.all(
        targetItems.map((it) =>
          updateUnansweredQuestionRecord(it, {
            status: 'answered',
            adminAnswer: answerText,
            answeredAt: nowIso,
            learnedEntryId: entryId
          })
        )
      );

      setQuestions((prev) => {
        const updatedMap = new Map(updatedRecords.map((r) => [r.id, r]));
        return prev.map((item) => updatedMap.get(item.id) || item);
      });

      setAnswerDrafts((prev) => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });

      notify(
        `Saved to Knowledge Base & resolved ${targetItems.length} question(s)! Chatbot learned it live.`
      );
    } catch (err: any) {
      notify(err?.message || 'Failed to save answer.', 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleDismissQuestion = async (record: UnansweredQuestionRecord) => {
    const updated = await updateUnansweredQuestionRecord(record, { status: 'dismissed' });
    setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    notify('Question marked as dismissed.');
  };

  const handleAddOrUpdateKb = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = newKbQuestion.trim();
    const a = newKbAnswer.trim();
    if (!q || !a) {
      notify('Question/Topic and Answer are both required.', 'error');
      return;
    }

    setSavingKb(true);
    try {
      const nowIso = new Date().toISOString();
      const parsedTags = newKbTags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

      const baseKb = getMergedChatbotKnowledge(draftPortfolio.chatbotKnowledge);
      let nextKb: ChatbotKnowledgeItem[];

      if (editingKbId) {
        nextKb = baseKb.map((item) =>
          item.id === editingKbId
            ? {
                ...item,
                category: newKbCategory.trim() || 'General',
                question: q,
                answer: a,
                tags: parsedTags,
                updatedAt: nowIso
              }
            : item
        );
      } else {
        const created: ChatbotKnowledgeItem = {
          id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          category: newKbCategory.trim() || 'FAQ & Services',
          question: q,
          answer: a,
          tags: parsedTags,
          language: 'all',
          enabled: true,
          source: 'admin',
          createdAt: nowIso,
          updatedAt: nowIso
        };
        nextKb = [created, ...baseKb];
      }

      await saveKnowledgeAndSync(nextKb);
      setEditingKbId(null);
      setNewKbQuestion('');
      setNewKbAnswer('');
      setNewKbTags('');
      notify(editingKbId ? 'Knowledge entry updated live!' : 'New Knowledge Base entry added live!');
    } catch (err: any) {
      notify(err?.message || 'Could not save Knowledge Base.', 'error');
    } finally {
      setSavingKb(false);
    }
  };

  const handleToggleKbEnabled = async (id: string) => {
    const baseKb = getMergedChatbotKnowledge(draftPortfolio.chatbotKnowledge);
    const nextKb = baseKb.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled, updatedAt: new Date().toISOString() } : item
    );
    await saveKnowledgeAndSync(nextKb);
    notify('Knowledge entry status updated.');
  };

  const handleSavePromptSettings = async () => {
    setSavingSettings(true);
    try {
      const nextSettings: ChatbotSettings = {
        ...(draftPortfolio.chatbotSettings || {}),
        customInstructions: customInstructions.trim(),
        allowAutoLogUnanswered: autoLogUnanswered,
        appsScriptBridgeUrl: appsScriptBridgeUrl.trim(),
        updatedAt: new Date().toISOString()
      };
      await saveKnowledgeAndSync(knowledgeList, nextSettings);
      notify('Chatbot System Prompt settings saved live!');
    } catch (err: any) {
      notify(err?.message || 'Failed to save prompt settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(APPS_SCRIPT_BRIDGE_CODE);
      } else {
        const ta = document.createElement('textarea');
        ta.value = APPS_SCRIPT_BRIDGE_CODE;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedScript(true);
      notify('Apps Script code copied! Paste it into script.google.com -> Code.gs');
      setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      notify('Could not copy automatically—select the code box below and press Ctrl+C.', 'error');
    }
  };

  const handleSaveBridgeUrl = async () => {
    const clean = appsScriptBridgeUrl.trim();
    if (clean && !isValidAppsScriptBridgeUrl(clean)) {
      notify(
        'Please paste a valid Google Apps Script Web App URL (starts with https://script.google.com/macros/s/.../exec).',
        'error'
      );
      return;
    }

    setSavingBridge(true);
    setBridgeTestResult(null);
    try {
      const nextSettings: ChatbotSettings = {
        ...(draftPortfolio.chatbotSettings || {}),
        customInstructions: customInstructions.trim(),
        allowAutoLogUnanswered: autoLogUnanswered,
        appsScriptBridgeUrl: clean,
        updatedAt: new Date().toISOString()
      };
      await saveKnowledgeAndSync(knowledgeList, nextSettings);
      notify(
        clean
          ? 'Apps Script AI Bridge URL saved live! GitHub Pages will now use real Gemini AI.'
          : 'Apps Script Bridge URL cleared.'
      );
    } catch (err: any) {
      notify(err?.message || 'Could not save Bridge URL.', 'error');
    } finally {
      setSavingBridge(false);
    }
  };

  const handleTestBridgeConnection = async () => {
    const targetUrl = appsScriptBridgeUrl.trim();
    if (!isValidAppsScriptBridgeUrl(targetUrl)) {
      setBridgeTestResult({
        ok: false,
        message: 'আগে একটি সঠিক https://script.google.com/macros/s/.../exec লিংক পেস্ট করুন।'
      });
      return;
    }

    setTestingBridge(true);
    setBridgeTestResult(null);
    try {
      const systemInstruction = buildBridgeSystemInstruction({
        cvDocument: JABER_CV_SYSTEM_DOCUMENT,
        portfolioSummary: buildPortfolioKnowledgeSummary(draftPortfolio),
        knowledgeEntries: knowledgeList.filter((k) => k.enabled !== false),
        customInstructions: customInstructions.trim(),
        language: 'bn'
      });

      const res = await callAppsScriptChatbotBridge(
        targetUrl,
        {
          message: 'জাবির এখন কোথায় কাজ করেন? এক লাইনে বলো।',
          systemInstruction,
          history: []
        },
        25000
      );

      if (res.success && res.reply) {
        setBridgeTestResult({
          ok: true,
          message: `কানেকশন সফল হয়েছে! (${res.model || 'Gemini AI'} লাইভ উত্তর দিচ্ছে)`,
          sampleReply: res.reply
        });
        notify('Apps Script AI Bridge test succeeded!');
      } else {
        setBridgeTestResult({
          ok: false,
          message: res.error || 'Bridge did not return a valid Gemini reply.'
        });
      }
    } catch (err: any) {
      setBridgeTestResult({
        ok: false,
        message:
          err?.message ||
          'Connection failed. Check that Web App deployment access is set to "Anyone".'
      });
    } finally {
      setTestingBridge(false);
    }
  };

  const confirmDeleteAction = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'question' && deleteTarget.record) {
      await deleteUnansweredQuestionRecord(deleteTarget.record);
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      notify('Question deleted.');
    } else if (deleteTarget.kind === 'kb') {
      const baseKb = getMergedChatbotKnowledge(draftPortfolio.chatbotKnowledge);
      const nextKb = baseKb.filter((item) => item.id !== deleteTarget.id);
      await saveKnowledgeAndSync(nextKb);
      notify('Knowledge entry deleted.');
    }
    setDeleteTarget(null);
  };

  const filteredKb = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return knowledgeList.filter((k) => {
      if (!qLower) return true;
      return (
        k.question.toLowerCase().includes(qLower) ||
        k.answer.toLowerCase().includes(qLower) ||
        (k.category || '').toLowerCase().includes(qLower) ||
        (k.tags || []).some((t) => t.toLowerCase().includes(qLower))
      );
    });
  }, [knowledgeList, searchQuery]);

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const renderSingleQuestionRow = (item: UnansweredQuestionRecord, compact = false) => {
    const draftVal = answerDrafts[item.id] ?? item.adminAnswer ?? '';
    const replyAction =
      item.visitorContact && (item.adminAnswer || draftVal.trim())
        ? buildVisitorReplyAction(
            item.visitorContact,
            item.question,
            item.adminAnswer || draftVal.trim()
          )
        : null;

    return (
      <div
        key={item.id}
        className={`rounded-xl border transition-colors ${
          compact
            ? 'p-3 bg-[#121419] border-white/[0.06]'
            : 'p-4 bg-[#0B0C10] border-white/[0.08]'
        } space-y-2.5`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                  item.status === 'pending'
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : item.status === 'answered'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-white/10 text-[#A7A298]'
                }`}
              >
                {item.status}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-[#D7D2C8] uppercase">
                {item.language}
              </span>
              <span className="text-[11px] text-[#8E8A82] flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatDate(item.askedAt)}
              </span>
              {!compact && (
                <span className="px-2 py-0.5 rounded-md bg-[#E4583B]/15 text-[#FF8A70] text-[10px] font-medium">
                  {item.normalizedTopic}
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-[#F4F0E8] leading-snug break-words">
              {item.question}
            </p>
            {item.visitorContact && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-[11px] text-sky-300">
                  <Mail className="w-3 h-3" />
                  <span>Visitor Contact: {item.visitorContact}</span>
                </span>
                {replyAction && (
                  <a
                    href={replyAction.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-300"
                  >
                    <Send className="w-3 h-3" />
                    <span>{replyAction.label}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.status === 'pending' && (
              <button
                type="button"
                onClick={() => handleDismissQuestion(item)}
                title="Dismiss without adding to KB"
                className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[#A7A298] hover:text-white cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setDeleteTarget({
                  kind: 'question',
                  id: item.id,
                  label: item.question,
                  record: item
                })
              }
              title="Delete question"
              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline answer editor for individual view (or showing already saved answer) */}
        {item.status === 'answered' && item.adminAnswer && !answerDrafts[item.id] ? (
          <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/25 text-xs text-emerald-100 space-y-1">
            <div className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider">
              Approved Answer in Knowledge Base
            </div>
            <p className="whitespace-pre-line leading-relaxed">{item.adminAnswer}</p>
          </div>
        ) : (
          !compact && (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                value={answerDrafts[item.id] ?? ''}
                onChange={(e) =>
                  setAnswerDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                placeholder="এখানে অফিসিয়াল উত্তর লিখুন (সেভ করলেই এটি Knowledge Base-এ যোগ হবে)..."
                className="w-full px-3 py-2 rounded-xl bg-[#14171E] border border-white/[0.09] text-xs text-[#F4F0E8] placeholder:text-[#8E8A82] focus:border-[#E4583B] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={categoryDrafts[item.id] ?? item.normalizedTopic}
                  onChange={(e) =>
                    setCategoryDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Category"
                  className="px-2.5 py-1.5 rounded-lg bg-[#14171E] border border-white/[0.08] text-[11px] text-[#D7D2C8] focus:border-[#E4583B] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingKey === item.id || !(answerDrafts[item.id] || '').trim()}
                  onClick={() => handleTeachFromQuestions([item], item.id)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#E4583B] hover:bg-[#D0492D] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {savingKey === item.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save &amp; Teach Bot</span>
                </button>
              </div>
            </div>
          )
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#E4583B] font-semibold">
            <Bot className="w-4 h-4" />
            <span>AI Chatbot &amp; Self-Learning Knowledge Base</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            AI Chatbot Manager
          </h2>
          <p className="text-xs text-[#A7A298] max-w-2xl leading-relaxed">
            ভিজিটরদের যেসব প্রশ্নের উত্তর এজেন্ট নলেজ বেসে পায়নি সেগুলো এখানে জমা হয়। আপনি উত্তর লিখে সেভ করলে তা সরাসরি জ্ঞানভান্ডারে যোগ হয়—এজেন্ট কখনোই নিজে ওয়েবসাইটের কনটেন্ট বদলায় না।
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loadingQuestions}
            className="px-3.5 py-2 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.09] text-xs font-medium text-[#F4F0E8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingQuestions ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-amber-300 mb-1">
            <span>Pending Questions</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-white tabular-nums">{counts.pending}</div>
          <div className="text-[11px] text-[#8E8A82]">অপেক্ষমাণ না জানা প্রশ্ন</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-emerald-300 mb-1">
            <span>Answered &amp; Taught</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-white tabular-nums">{counts.answered}</div>
          <div className="text-[11px] text-[#8E8A82]">সমাধান ও শেখানো হয়েছে</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-[#E4583B] mb-1">
            <span>Question Clusters</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-white tabular-nums">{clusters.length}</div>
          <div className="text-[11px] text-[#8E8A82]">একই ধরনের প্রশ্নের গুচ্ছ</div>
        </div>
        <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/[0.08]">
          <div className="flex items-center justify-between text-xs text-sky-300 mb-1">
            <span>Knowledge Base</span>
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-white tabular-nums">{knowledgeList.length}</div>
          <div className="text-[11px] text-[#8E8A82]">সক্রিয় Q&amp;A ও তথ্য</div>
        </div>
      </div>

      {/* Quick GitHub Pages AI Bridge Notice */}
      {!isBridgeConnected && subTab !== 'bridge' && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-amber-300" />
              <span>GitHub Pages-এ আসল Gemini AI চালু করতে Apps Script Bridge যুক্ত করুন</span>
            </div>
            <p className="text-[11px] text-amber-200/80">
              পাশের <strong>Apps Script Bridge</strong> ট্যাব থেকে ১-ক্লিকে রেডিমেড কোড কপি করে লিংক বসালেই <code>jaberhosain.github.io</code>-তেও প্রিভিউর মতো আসল AI চলবে।
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('bridge')}
            className="px-3.5 py-2 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] text-white text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>কোড কপি ও সেটআপ করুন</span>
          </button>
        </div>
      )}

      {/* Sub-Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('questions')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'questions'
              ? 'bg-[#E4583B] text-white'
              : 'bg-[#121419] text-[#D7D2C8] hover:text-white border border-white/[0.08]'
          }`}
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Unanswered Questions ({counts.pending})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('knowledge')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'knowledge'
              ? 'bg-[#E4583B] text-white'
              : 'bg-[#121419] text-[#D7D2C8] hover:text-white border border-white/[0.08]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Knowledge Base ({knowledgeList.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('bridge')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'bridge'
              ? 'bg-[#E4583B] text-white'
              : 'bg-[#121419] text-[#D7D2C8] hover:text-white border border-white/[0.08]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>GitHub AI Bridge</span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
              isBridgeConnected
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {isBridgeConnected ? 'Live' : 'Setup'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('prompt')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'prompt'
              ? 'bg-[#E4583B] text-white'
              : 'bg-[#121419] text-[#D7D2C8] hover:text-white border border-white/[0.08]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>System Prompt</span>
        </button>
      </div>

      {/* ================================================= */}
      {/* SUB-TAB 1: UNANSWERED QUESTIONS + CLUSTERING       */}
      {/* ================================================= */}
      {subTab === 'questions' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['pending', 'answered', 'dismissed', 'all'] as StatusFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'bg-[#0B0C10] text-[#A7A298] border border-white/[0.07] hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E8A82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search questions or contact..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-xs text-white placeholder:text-[#8E8A82] focus:border-[#E4583B] focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl bg-[#0B0C10] border border-white/[0.08] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('clustered')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    viewMode === 'clustered' ? 'bg-[#E4583B] text-white' : 'text-[#A7A298]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Grouped</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                    viewMode === 'list' ? 'bg-[#E4583B] text-white' : 'text-[#A7A298]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>All List</span>
                </button>
              </div>
            </div>
          </div>

          {loadingQuestions ? (
            <div className="p-10 rounded-xl bg-[#0B0C10] border border-white/[0.08] flex items-center justify-center gap-2 text-xs text-[#A7A298]">
              <Loader2 className="w-4 h-4 animate-spin text-[#E4583B]" />
              <span>Loading unanswered questions...</span>
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="p-10 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-center space-y-2">
              <Sparkles className="w-6 h-6 text-[#E4583B] mx-auto" />
              <p className="text-sm font-medium text-white">
                {statusFilter === 'pending'
                  ? 'No pending unanswered questions right now!'
                  : 'No questions match your current filter.'}
              </p>
              <p className="text-xs text-[#8E8A82] max-w-md mx-auto">
                যখন কোনো ভিজিটর চ্যাটবটে এমন প্রশ্ন করবে যার উত্তর ডেটাবেসে নেই, সেটি স্বয়ংক্রিয়ভাবে এখানে Pending হিসেবে জমা হবে।
              </p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-3">
              {filteredQuestions.map((item) => renderSingleQuestionRow(item, false))}
            </div>
          ) : (
            <div className="space-y-4">
              {clusters.map((cluster) => {
                const clusterDraftKey = `cluster:${cluster.clusterKey}`;
                const pendingItems = cluster.items.filter((i) => i.status === 'pending');
                const targetToTeach = pendingItems.length > 0 ? pendingItems : [cluster.items[0]];

                return (
                  <div
                    key={cluster.clusterKey}
                    className="p-4 sm:p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#E4583B]" />
                        <h3 className="text-sm font-semibold text-white">
                          {cluster.normalizedTopic}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-[#E4583B]/15 text-[#FF8A70] text-[11px] font-semibold tabular-nums">
                          {cluster.items.length} বার জিজ্ঞাসিত
                        </span>
                      </div>
                      {cluster.items.length >= 2 && (
                        <span className="text-[11px] text-amber-300">
                          গুরুত্বপূর্ণ: এই বিষয়ে ওয়েবসাইট বা নলেজ বেসে তথ্য যোগ করা উচিত
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {cluster.items.map((item) => renderSingleQuestionRow(item, true))}
                    </div>

                    {pendingItems.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#14171E] border border-white/[0.08] space-y-2.5">
                        <label className="block text-xs font-semibold text-[#F4F0E8]">
                          এই গুচ্ছের {pendingItems.length}টি প্রশ্নের উত্তর লিখুন (Knowledge Base-এ সেভ হবে):
                        </label>
                        <textarea
                          rows={2}
                          value={answerDrafts[clusterDraftKey] || ''}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({
                              ...prev,
                              [clusterDraftKey]: e.target.value
                            }))
                          }
                          placeholder="একটি পরিষ্কার ও সঠিক উত্তর লিখুন (বাংলা বা ইংরেজিতে)..."
                          className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.09] text-xs text-white placeholder:text-[#8E8A82] focus:border-[#E4583B] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={categoryDrafts[clusterDraftKey] ?? cluster.normalizedTopic}
                            onChange={(e) =>
                              setCategoryDrafts((prev) => ({
                                ...prev,
                                [clusterDraftKey]: e.target.value
                              }))
                            }
                            placeholder="Topic / Category"
                            className="px-3 py-1.5 rounded-lg bg-[#0B0C10] border border-white/[0.08] text-xs text-[#D7D2C8] focus:border-[#E4583B] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={
                              savingKey === clusterDraftKey ||
                              !(answerDrafts[clusterDraftKey] || '').trim()
                            }
                            onClick={() =>
                              handleTeachFromQuestions(targetToTeach, clusterDraftKey)
                            }
                            className="px-4 py-2 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {savingKey === clusterDraftKey ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save &amp; Teach Knowledge Base</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-TAB 2: KNOWLEDGE BASE EDITOR                  */}
      {/* ================================================= */}
      {subTab === 'knowledge' && (
        <div className="space-y-6">
          {/* Safety Info Banner */}
          <div className="p-4 rounded-xl bg-[#0B0C10] border border-emerald-500/25 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs text-[#D7D2C8] leading-relaxed">
              <strong className="text-white">Automatic Live Sync:</strong> আপনার CV (`Md_Jaber_Hosain_CV_v5`), ভিডিও, গ্রাফিক ডিজাইন প্রজেক্ট ও যোগাযোগের তথ্য চ্যাটবট এমনিতেই পড়ে। নিচের Knowledge Base-এ যোগ করা প্রতিটি প্রশ্ন-উত্তর সেভ করার সাথে সাথেই ওয়েবসাইটের লাইভ চ্যাটবটে কার্যকর হয়।
            </div>
          </div>

          {/* Add / Edit Knowledge Form */}
          <form
            onSubmit={handleAddOrUpdateKb}
            className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#E4583B]" />
                <span>
                  {editingKbId ? 'Edit Knowledge Entry' : 'Add New Q&A or Topic Knowledge'}
                </span>
              </h3>
              {editingKbId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingKbId(null);
                    setNewKbQuestion('');
                    setNewKbAnswer('');
                    setNewKbTags('');
                  }}
                  className="text-xs text-[#A7A298] hover:text-white underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#A7A298] mb-1">
                  Category / Topic
                </label>
                <input
                  type="text"
                  value={newKbCategory}
                  onChange={(e) => setNewKbCategory(e.target.value)}
                  placeholder="e.g. Pricing, Turnaround, Video Editing"
                  className="w-full px-3 py-2 rounded-xl bg-[#14171E] border border-white/[0.08] text-xs text-white focus:border-[#E4583B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#A7A298] mb-1">
                  Keywords / Tags (comma-separated, Bangla &amp; English)
                </label>
                <input
                  type="text"
                  value={newKbTags}
                  onChange={(e) => setNewKbTags(e.target.value)}
                  placeholder="e.g. rate, price, দাম, রেট, প্যাকেজ"
                  className="w-full px-3 py-2 rounded-xl bg-[#14171E] border border-white/[0.08] text-xs text-white focus:border-[#E4583B] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#A7A298] mb-1">
                Sample Question or Topic Title *
              </label>
              <input
                type="text"
                value={newKbQuestion}
                onChange={(e) => setNewKbQuestion(e.target.value)}
                placeholder="e.g. একটি রিলস ভিডিও এডিট করতে কত সময় ও বাজেট লাগে?"
                className="w-full px-3 py-2 rounded-xl bg-[#14171E] border border-white/[0.08] text-xs text-white focus:border-[#E4583B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#A7A298] mb-1">
                Official Approved Answer *
              </label>
              <textarea
                rows={3}
                value={newKbAnswer}
                onChange={(e) => setNewKbAnswer(e.target.value)}
                placeholder="এজেন্ট যেন এখান থেকে তথ্য নিয়ে নিজের ভাষায় গুছিয়ে বলতে পারে, সেরকম পরিষ্কার তথ্য দিন..."
                className="w-full px-3 py-2 rounded-xl bg-[#14171E] border border-white/[0.08] text-xs text-white focus:border-[#E4583B] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  const existingIds = new Set(knowledgeList.map((k) => k.id));
                  const merged = [
                    ...knowledgeList,
                    ...DEFAULT_CHATBOT_KNOWLEDGE.filter((d) => !existingIds.has(d.id))
                  ];
                  await saveKnowledgeAndSync(merged);
                  notify('Starter Knowledge entries restored.');
                }}
                className="px-3 py-2 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.08] text-xs text-[#D7D2C8] cursor-pointer"
              >
                Restore Starter Entries
              </button>

              <button
                type="submit"
                disabled={savingKb}
                className="px-4 py-2 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingKb ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{editingKbId ? 'Update Live Entry' : 'Add to Knowledge Base'}</span>
              </button>
            </div>
          </form>

          {/* Search & Existing Knowledge Entries */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white">
                Stored Knowledge Entries ({filteredKb.length})
              </h3>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E8A82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter knowledge..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-xs text-white placeholder:text-[#8E8A82] focus:border-[#E4583B] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredKb.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    entry.enabled
                      ? 'bg-[#0B0C10] border-white/[0.08]'
                      : 'bg-[#0B0C10]/60 border-white/[0.04] opacity-65'
                  } space-y-2`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#E4583B]/15 text-[#FF8A70] text-[10px] font-semibold">
                        {entry.category || 'General'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.06] text-[10px] text-[#A7A298]">
                        {entry.source === 'learned_from_question'
                          ? 'Learned from Visitor'
                          : entry.source === 'default'
                          ? 'Starter KB'
                          : 'Admin Added'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleKbEnabled(entry.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                          entry.enabled
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                            : 'bg-white/[0.06] text-[#A7A298]'
                        }`}
                      >
                        {entry.enabled ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKbId(entry.id);
                          setNewKbCategory(entry.category || 'FAQ & Services');
                          setNewKbQuestion(entry.question);
                          setNewKbAnswer(entry.answer);
                          setNewKbTags((entry.tags || []).join(', '));
                        }}
                        className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[#D7D2C8] cursor-pointer"
                        title="Edit entry"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({
                            kind: 'kb',
                            id: entry.id,
                            label: entry.question
                          })
                        }
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-white">{entry.question}</div>
                  <p className="text-xs text-[#D7D2C8] leading-relaxed whitespace-pre-line">
                    {entry.answer}
                  </p>
                  {entry.tags && entry.tags.length > 0 && (
                    <div className="text-[10px] text-[#8E8A82]">
                      Tags: {entry.tags.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-TAB 3: GITHUB PAGES APPS SCRIPT AI BRIDGE      */}
      {/* ================================================= */}
      {subTab === 'bridge' && (
        <div className="space-y-5">
          {/* Status + Step-by-Step Guide */}
          <div className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    GitHub Pages AI Bridge (Google Apps Script)
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                      isBridgeConnected
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isBridgeConnected ? 'Connected & Live' : 'Not Connected Yet'}
                  </span>
                </div>
                <p className="text-xs text-[#A7A298] leading-relaxed">
                  Cloud Run, Vercel বা Netlify ছাড়াই আপনার <strong>jaberhosain.github.io</strong> ওয়েবসাইটে আসল Gemini AI চ্যাটবট চালানোর জন্য নিচের ৪টি ধাপ অনুসরণ করুন।
                </p>
              </div>
              <a
                href="https://script.google.com/home/start"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#171A21] hover:bg-[#1E222B] border border-white/[0.1] text-xs font-semibold text-[#F4F0E8] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Open Apps Script</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#E4583B]" />
              </a>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#D7D2C8]">
              <li className="p-3 rounded-xl bg-[#121419] border border-white/[0.06] space-y-1">
                <div className="font-semibold text-white">১. কোড কপি করে পেস্ট করুন</div>
                <p className="text-[11px] text-[#A7A298] leading-relaxed">
                  নিচের <strong className="text-white">Copy Apps Script Code</strong> বাটনে চাপ দিয়ে কোড কপি করুন → <code>script.google.com</code>-এ <strong>New Project</strong> খুলে <code>Code.gs</code>-এর আগের লেখা মুছে পেস্ট করে সেভ (Ctrl+S) করুন।
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#121419] border border-white/[0.06] space-y-1">
                <div className="font-semibold text-white">২. Script Properties-এ API Key রাখুন</div>
                <p className="text-[11px] text-[#A7A298] leading-relaxed">
                  Apps Script-এর বাম পাশে <strong>Project Settings (⚙️) → Script Properties → Add script property</strong>-এ গিয়ে Property: <code className="text-amber-300">GEMINI_API_KEY</code> এবং Value-তে আপনার AI Studio API Key দিয়ে Save করুন।
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#121419] border border-white/[0.06] space-y-1">
                <div className="font-semibold text-white">৩. Web App হিসেবে Deploy করুন</div>
                <p className="text-[11px] text-[#A7A298] leading-relaxed">
                  ওপরে ডানদিকে <strong>Deploy → New deployment → Web app</strong> সিলেক্ট করুন। <strong>Execute as: Me</strong> এবং <strong>Who has access: Anyone</strong> দিয়ে <strong>Deploy</strong> চাপুন এবং অনুমোদন (Authorize) দিন।
                </p>
              </li>
              <li className="p-3 rounded-xl bg-[#121419] border border-white/[0.06] space-y-1">
                <div className="font-semibold text-white">৪. Web App URL নিচে Save করুন</div>
                <p className="text-[11px] text-[#A7A298] leading-relaxed">
                  পাওয়া <code>https://script.google.com/macros/s/.../exec</code> লিংকটি নিচের ঘরে পেস্ট করে <strong>Save Live</strong> চাপুন এবং <strong>Test AI Bridge</strong> দিয়ে যাচাই করুন!
                </p>
              </li>
            </ol>
          </div>

          {/* Web App URL Save + Live Test */}
          <div className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-white mb-1">
                Google Apps Script Web App URL (Live Synced to Firestore)
              </label>
              <p className="text-[11px] text-[#8E8A82] mb-2">
                এখানে শুধু Deploy করা Web App লিংকটি দেবেন (কোনো API Key এখানে দেবেন না)। সেভ করলেই আপনার GitHub Pages ওয়েবসাইটে এটি স্বয়ংক্রিয়ভাবে কাজ শুরু করবে।
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={appsScriptBridgeUrl}
                  onChange={(e) => setAppsScriptBridgeUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#14171E] border border-white/[0.1] text-xs font-mono text-white placeholder:text-[#6F6B64] focus:border-[#E4583B] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingBridge}
                  onClick={handleSaveBridgeUrl}
                  className="px-4 py-2.5 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {savingBridge ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Live URL</span>
                </button>
                <button
                  type="button"
                  disabled={testingBridge || !appsScriptBridgeUrl.trim()}
                  onClick={handleTestBridgeConnection}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/30 disabled:opacity-40 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {testingBridge ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-white" />
                  )}
                  <span>Test AI Bridge</span>
                </button>
              </div>
            </div>

            {bridgeTestResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  bridgeTestResult.ok
                    ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                    : 'bg-rose-950/35 border-rose-500/35 text-rose-200'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  {bridgeTestResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{bridgeTestResult.message}</span>
                </div>
                {bridgeTestResult.sampleReply && (
                  <p className="text-[11px] text-emerald-100/90 pl-5 whitespace-pre-line">
                    “{bridgeTestResult.sampleReply}”
                  </p>
                )}
              </div>
            )}
          </div>

          {/* One-Click Copyable Apps Script Code Box */}
          <div className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#E4583B]" />
                  <span>Ready-to-Paste Google Apps Script Code (Code.gs)</span>
                </h3>
                <p className="text-[11px] text-[#8E8A82]">
                  নিচের বাটনে ১ বার ক্লিক করলেই সম্পূর্ণ কোড কপি হয়ে যাবে—সরাসরি Apps Script-এ পেস্ট করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyAppsScript}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  copiedScript
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#E4583B] hover:bg-[#D0492D] text-white'
                }`}
              >
                {copiedScript ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>কপি হয়েছে! (Copied)</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Apps Script Code</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-[#07080B] border border-white/[0.08] text-[11px] leading-relaxed text-[#D7D2C8] font-mono overflow-x-auto max-h-[360px] overflow-y-auto select-all">
              <code>{APPS_SCRIPT_BRIDGE_CODE}</code>
            </pre>
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* SUB-TAB 4: SYSTEM PROMPT & GUARDRAILS             */}
      {/* ================================================= */}
      {subTab === 'prompt' && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Active Core System Prompt Rules (Locked Guardrails)
              </h3>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(CORE_SYSTEM_PROMPT_RULES.join('\n'));
                  notify('System prompt rules copied.');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#171A21] border border-white/[0.08] text-[11px] text-[#D7D2C8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </button>
            </div>
            <ul className="space-y-2">
              {CORE_SYSTEM_PROMPT_RULES.map((rule, i) => (
                <li
                  key={i}
                  className="p-3 rounded-xl bg-[#121419] border border-white/[0.06] text-xs text-[#D7D2C8] leading-relaxed"
                >
                  {rule}
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5 rounded-2xl bg-[#0B0C10] border border-white/[0.09] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Auto-Log Unanswered Questions
                </h3>
                <p className="text-xs text-[#8E8A82]">
                  ভিজিটরের কোনো প্রশ্নের উত্তর না পাওয়া গেলে স্বয়ংক্রিয়ভাবে Pending তালিকায় সেভ করবে।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoLogUnanswered((v) => !v)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  autoLogUnanswered
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-white/[0.05] border-white/[0.08] text-[#A7A298]'
                }`}
              >
                {autoLogUnanswered ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#F4F0E8] mb-1.5">
                Extra Studio Instructions (Optional)
              </label>
              <textarea
                rows={4}
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="যদি চ্যাটবটের জন্য অতিরিক্ত কোনো নির্দেশনা দিতে চান (যেমন: 'ঈদের ছুটির সময়ে ডেলিভারি ১ দিন বেশি সময় লাগবে' বা বিশেষ কোনো অফার), এখানে লিখুন..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#14171E] border border-white/[0.08] text-xs text-white placeholder:text-[#8E8A82] focus:border-[#E4583B] focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSavePromptSettings}
                className="px-4 py-2 rounded-xl bg-[#E4583B] hover:bg-[#D0492D] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingSettings ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Save Chatbot Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'question' ? 'Delete Question?' : 'Delete Knowledge Entry?'}
        itemName={deleteTarget?.label}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteAction}
      />
    </div>
  );
};
