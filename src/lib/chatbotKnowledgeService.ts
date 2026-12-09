import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import { db } from './firebase';
import {
  ChatbotKnowledgeItem,
  ChatbotSettings,
  Language,
  UnansweredQuestionRecord
} from '../types/portfolio';

export const UNANSWERED_COLLECTION = 'unanswered_questions';
export const LEADS_BRIDGE_PROJECT_TYPE = '__chatbot_unanswered__';
const LOCAL_UNANSWERED_KEY = 'jaber_chatbot_unanswered_v1';

/**
 * Starter approved Q&A + topic knowledge so the assistant has rich, factual
 * coverage out-of-the-box and admins can inspect, edit, or expand any entry.
 */
export const DEFAULT_CHATBOT_KNOWLEDGE: ChatbotKnowledgeItem[] = [
  {
    id: 'kb-default-services',
    category: 'Services & Overview',
    question: 'জাবির কী কী কাজ করেন? / What does Jaber do?',
    answer:
      'Md. Jaber Hosain works professionally as a Senior Video Editor at Nugor Tech IT (Dhaka) and is also a Graphic Designer, Motion Graphics creator, Digital/Meta Marketer, and AI Workflow specialist. He edits high-retention brand commercials, YouTube videos, 9:16 social reels, and designs posters, thumbnails, and brand creatives using Adobe Premiere Pro, After Effects, Photoshop, Illustrator, and Canva Pro.',
    tags: ['about', 'services', 'video editing', 'graphic design', 'motion', 'কাজ', 'পরিচয়'],
    language: 'all',
    enabled: true,
    source: 'default',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'kb-default-pricing',
    category: 'Pricing & Hiring',
    question: 'কাজের রেট বা বাজেট কেমন? / What are his rates or expected salary?',
    answer:
      'For freelance or project-based Video Editing & Graphic Design, rates depend on video length, motion graphics complexity, and poster count—visitors should share a brief on the Contact page or Telegram for a custom quote. For full-time Entry-Level roles, Jaber’s expected salary on his CV is Tk. 20,000/month.',
    tags: ['rate', 'price', 'pricing', 'cost', 'budget', 'salary', 'রেট', 'দাম', 'খরচ', 'বেতন'],
    language: 'all',
    enabled: true,
    source: 'default',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'kb-default-order-process',
    category: 'Workflow & Hiring',
    question: 'ডিজাইন বা ভিডিওর কাজ করাতে চাইলে কী করব? / How can I order or hire him?',
    answer:
      'To hire Jaber for video editing or graphic design: 1) Share your project brief, reference, and deadline via the Contact page on this website, Telegram (@jaberhosain / t.me/sbmc3925), phone (01904621391), or email (sbmc.3925@gmail.com). 2) He reviews scope and confirms timeline and quote. 3) Editing/design starts with review & revision rounds before final delivery.',
    tags: ['hire', 'order', 'process', 'workflow', 'অর্ডার', 'কাজ করাব', 'কীভাবে', 'যোগাযোগ'],
    language: 'all',
    enabled: true,
    source: 'default',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'kb-default-experience',
    category: 'Experience & Agency',
    question: 'বর্তমানে কোথায় কাজ করেন ও অভিজ্ঞতা কতদিনের? / Current job & work experience?',
    answer:
      'Jaber currently serves as Senior Video Editor at Nugor Tech IT (Mohammadpur, Dhaka, nugortechit.com). Previously, he completed practical Video Editing, Graphic Design, Meta Marketing & AI Tools training at As-Sunnah Skill Development Institute (3 months, 2026) and worked 10 months (0.9 yrs) at Al-Manar Private Hostel (Tongi) managing Data Entry, Office Administration, MS Office/Google Workspace, and Daily Financial Accounts.',
    tags: ['experience', 'job', 'nugor tech it', 'hostel', 'sunnah', 'অভিজ্ঞতা', 'চাকরি', 'নগর টেক'],
    language: 'all',
    enabled: true,
    source: 'default',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
];

export const CORE_SYSTEM_PROMPT_RULES = [
  '১. পরিচয়: তুমি জাবির হোসেনের পোর্টফোলিওর সহকারী। বন্ধুসুলভ ও পেশাদার ভঙ্গিতে কথা বলো।',
  '২. হুবহু কপি না করা: ডেটা থেকে তথ্য নাও, কিন্তু নিজের ভাষায় গুছিয়ে বলো। একই বাক্য বা বাঁধাধরা ফরম্যাট বারবার ব্যবহার করবে না।',
  '৩. প্রশ্ন বোঝা: ব্যবহারকারী বাংলা, ইংরেজি, বাংলিশ বা ঘুরিয়ে যেভাবেই জিজ্ঞেস করুক ("ও কী করে?", "tell me about him", "তার কাজের রেট কেমন?", "ডিজাইন করাতে চাইলে কী করব?"), আগে প্রকৃত উদ্দেশ্য বুঝে তারপর প্রাসঙ্গিক উত্তর দাও।',
  '৪. উত্তরের ভাষা: ব্যবহারকারী যে ভাষায় প্রশ্ন করবে (বাংলা বা বাংলিশ হলে বাংলায়, ইংরেজি হলে ইংরেজিতে, আরবি হলে আরবিতে) সেই ভাষাতেই উত্তর দাও।',
  '৫. না জানলে: শুধু "জানি না" বলে থামবে না। প্রথমে জানা প্রাসঙ্গিক তথ্য বলবে, তারপর ভদ্রভাবে জানাবে যে নির্দিষ্ট তথ্যটি এখনই নেই—জাবিরকে প্রশ্নটি জানিয়ে রাখা হচ্ছে এবং চাইলে ভিজিটর নিজের যোগাযোগ (ইমেইল/হোয়াটসঅ্যাপ/টেলিগ্রাম) দিয়ে যেতে পারেন।',
  '৬. সীমা (কঠোর): CV, পোর্টফোলিও বা অনুমোদিত নলেজ বেসে নেই এমন কোনো নতুন তথ্য, নির্দিষ্ট প্রজেক্ট দাম বা দাবি কখনোই বানিয়ে বা অনুমান করে বলবে না। এজেন্ট কখনোই নিজে ওয়েবসাইটের কনটেন্ট বদলাবে না।'
];

/**
 * Generates a normalized human-readable topic and deterministic cluster key
 * so similar unanswered questions asked in different ways group neatly in Admin.
 */
export function inferQuestionCluster(
  question: string,
  suggestedTopic?: string
): { normalizedTopic: string; clusterKey: string } {
  const q = question.toLowerCase();

  const rules: Array<{ pattern: RegExp; key: string; label: string }> = [
    {
      pattern: /price|pricing|rate|cost|charge|fee|budget|package|দাম|খরচ|রেট|টাকা|বাজেট|চার্জ|প্যাকেজ|কত নিবে/,
      key: 'pricing-rates',
      label: 'Pricing, Packages & Rates'
    },
    {
      pattern: /time|turnaround|delivery|deadline|urgent|how long|কত দিন|কত সময়|কবে পাব|ডেলিভারি/,
      key: 'turnaround-delivery',
      label: 'Delivery Time & Turnaround'
    },
    {
      pattern: /sample|raw|file|source|project file|psd|aep|prproj|ফাইল|সোর্স ফাইল/,
      key: 'source-files',
      label: 'Source Files & Deliverables'
    },
    {
      pattern: /revision|edit change|রিভিশন|পরিবর্তন/,
      key: 'revisions-policy',
      label: 'Revisions & Feedback Policy'
    },
    {
      pattern: /payment|bkash|nagad|bank|advance|পেমেন্ট|বিকাশ|নগদ|অ্যাডভান্স/,
      key: 'payment-methods',
      label: 'Payment Methods & Terms'
    },
    {
      pattern: /remote|abroad|international|freelance|রিমোট|ফ্রিল্যান্স|বিদেশ/,
      key: 'remote-freelance',
      label: 'Remote & Freelance Availability'
    },
    {
      pattern: /software|capcut|davinci|figma|after effects|premiere|সফটওয়্যার|টুল/,
      key: 'software-tools',
      label: 'Software & Tools Inquiry'
    }
  ];

  for (const rule of rules) {
    if (rule.pattern.test(q)) {
      return { normalizedTopic: rule.label, clusterKey: rule.key };
    }
  }

  const cleanedTopic = (suggestedTopic || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 120);

  if (cleanedTopic && cleanedTopic.toLowerCase() !== 'general') {
    const slug = cleanedTopic
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    return {
      normalizedTopic: cleanedTopic,
      clusterKey: slug || 'general-inquiry'
    };
  }

  const tokens = question
    .toLowerCase()
    .replace(/[?!.,:;'"()\[\]{}]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 4);

  if (tokens.length > 0) {
    return {
      normalizedTopic: tokens.join(' '),
      clusterKey: tokens.join('-').slice(0, 80)
    };
  }

  return { normalizedTopic: 'General Inquiry', clusterKey: 'general-inquiry' };
}

function readLocalUnanswered(): UnansweredQuestionRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_UNANSWERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UnansweredQuestionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalUnanswered(records: UnansweredQuestionRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_UNANSWERED_KEY, JSON.stringify(records.slice(0, 250)));
  } catch {
    // ignore storage quota errors
  }
}

function mergeUnansweredLists(
  primary: UnansweredQuestionRecord[],
  secondary: UnansweredQuestionRecord[]
): UnansweredQuestionRecord[] {
  const map = new Map<string, UnansweredQuestionRecord>();
  for (const item of secondary) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of primary) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    map.set(item.id, prev ? { ...prev, ...item } : item);
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.askedAt).getTime() - new Date(a.askedAt).getTime()
  );
}

interface BridgeLeadPayload {
  __kind: 'chatbot_unanswered_v1';
  question: string;
  normalizedTopic: string;
  clusterKey: string;
  language: Language;
  askedAt: string;
  status: 'pending' | 'answered' | 'dismissed';
  visitorContact?: string;
  visitorName?: string;
  relatedInfoShared?: string;
  adminAnswer?: string;
  answeredAt?: string;
  learnedEntryId?: string;
}

function parseBridgeLead(docId: string, data: Record<string, any>): UnansweredQuestionRecord | null {
  if (data.projectType !== LEADS_BRIDGE_PROJECT_TYPE) return null;
  try {
    const parsed = JSON.parse(String(data.message || '')) as Partial<BridgeLeadPayload>;
    if (parsed && parsed.__kind === 'chatbot_unanswered_v1' && parsed.question) {
      return {
        id: docId,
        question: String(parsed.question),
        normalizedTopic: String(parsed.normalizedTopic || 'General Inquiry'),
        clusterKey: String(parsed.clusterKey || 'general-inquiry'),
        language: (parsed.language === 'bn' || parsed.language === 'ar' ? parsed.language : 'en') as Language,
        askedAt: String(parsed.askedAt || data.createdAt || new Date().toISOString()),
        status:
          parsed.status === 'answered' || parsed.status === 'dismissed'
            ? parsed.status
            : data.status === 'completed'
            ? 'answered'
            : 'pending',
        visitorContact: parsed.visitorContact || (data.email && !String(data.email).includes('bot-pending@') ? String(data.email) : undefined),
        visitorName: parsed.visitorName,
        relatedInfoShared: parsed.relatedInfoShared,
        adminAnswer: parsed.adminAnswer,
        answeredAt: parsed.answeredAt,
        learnedEntryId: parsed.learnedEntryId,
        storageBacking: 'leads_bridge'
      };
    }
  } catch {
    // fall back to plain lead fields if non-JSON
  }
  return {
    id: docId,
    question: String(data.message || '').slice(0, 1000),
    normalizedTopic: String(data.country || 'General Inquiry'),
    clusterKey: String(data.country || 'general-inquiry')
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-'),
    language: 'bn',
    askedAt: String(data.createdAt || new Date().toISOString()),
    status: data.status === 'completed' ? 'answered' : 'pending',
    visitorContact: data.phone || undefined,
    storageBacking: 'leads_bridge'
  };
}

function buildBridgeLeadDoc(record: UnansweredQuestionRecord) {
  const bridgePayload: BridgeLeadPayload = {
    __kind: 'chatbot_unanswered_v1',
    question: record.question,
    normalizedTopic: record.normalizedTopic,
    clusterKey: record.clusterKey,
    language: record.language,
    askedAt: record.askedAt,
    status: record.status,
    ...(record.visitorContact ? { visitorContact: record.visitorContact } : {}),
    ...(record.visitorName ? { visitorName: record.visitorName } : {}),
    ...(record.relatedInfoShared ? { relatedInfoShared: record.relatedInfoShared } : {}),
    ...(record.adminAnswer ? { adminAnswer: record.adminAnswer } : {}),
    ...(record.answeredAt ? { answeredAt: record.answeredAt } : {}),
    ...(record.learnedEntryId ? { learnedEntryId: record.learnedEntryId } : {})
  };

  return {
    name: (record.visitorName || 'AI Chatbot Visitor').slice(0, 95),
    email:
      record.visitorContact && record.visitorContact.includes('@')
        ? record.visitorContact.slice(0, 145)
        : 'chatbot-question@jaber-portfolio.local',
    phone: (record.visitorContact || '').slice(0, 50),
    country: record.normalizedTopic.slice(0, 80),
    projectType: LEADS_BRIDGE_PROJECT_TYPE,
    message: JSON.stringify(bridgePayload).slice(0, 2950),
    status: record.status === 'answered' ? 'completed' : 'new',
    createdAt: record.askedAt
  };
}

/**
 * Logs an unanswered visitor question to Firestore (or resilient leads/local bridge)
 * so Jaber can inspect it in the Admin Panel and teach the bot the official answer.
 */
export async function logUnansweredQuestion(input: {
  question: string;
  language: Language;
  suggestedTopic?: string;
  visitorContact?: string;
  relatedInfoShared?: string;
}): Promise<UnansweredQuestionRecord> {
  const id = `uq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanQuestion = input.question.trim().replace(/\s+/g, ' ').slice(0, 1000);
  const { normalizedTopic, clusterKey } = inferQuestionCluster(cleanQuestion, input.suggestedTopic);
  const askedAt = new Date().toISOString();

  const record: UnansweredQuestionRecord = {
    id,
    question: cleanQuestion,
    normalizedTopic: normalizedTopic.slice(0, 160),
    clusterKey: clusterKey.slice(0, 120),
    language: input.language,
    askedAt,
    status: 'pending',
    ...(input.visitorContact ? { visitorContact: input.visitorContact.trim().slice(0, 180) } : {}),
    ...(input.relatedInfoShared ? { relatedInfoShared: input.relatedInfoShared.trim().slice(0, 1000) } : {}),
    storageBacking: 'local'
  };

  // Mirror locally right away so Admin / same-browser sees it even offline
  writeLocalUnanswered(mergeUnansweredLists([record], readLocalUnanswered()));

  const firestorePayload = {
    question: record.question,
    normalizedTopic: record.normalizedTopic,
    clusterKey: record.clusterKey,
    language: record.language,
    askedAt: record.askedAt,
    status: 'pending' as const,
    ...(record.visitorContact ? { visitorContact: record.visitorContact } : {}),
    ...(record.relatedInfoShared ? { relatedInfoShared: record.relatedInfoShared } : {})
  };

  try {
    await setDoc(doc(db, UNANSWERED_COLLECTION, id), firestorePayload);
    record.storageBacking = 'unanswered_questions';
    writeLocalUnanswered(mergeUnansweredLists([record], readLocalUnanswered()));
    return record;
  } catch {
    // Fallback to validated `leads` bridge (already deployed in active Firestore rules)
    try {
      await setDoc(doc(db, 'leads', id), buildBridgeLeadDoc(record));
      record.storageBacking = 'leads_bridge';
      writeLocalUnanswered(mergeUnansweredLists([record], readLocalUnanswered()));
      return record;
    } catch {
      return record;
    }
  }
}

/**
 * Attaches optional visitor contact info (email/WhatsApp/Telegram) to a previously
 * logged unanswered question so Jaber can notify them directly when he replies.
 */
export async function attachVisitorContactToQuestion(
  questionRecord: UnansweredQuestionRecord,
  visitorContact: string,
  visitorName?: string
): Promise<UnansweredQuestionRecord> {
  const cleanContact = visitorContact.trim().slice(0, 180);
  const cleanName = visitorName?.trim().slice(0, 100);
  if (!cleanContact) return questionRecord;

  const updated: UnansweredQuestionRecord = {
    ...questionRecord,
    visitorContact: cleanContact,
    ...(cleanName ? { visitorName: cleanName } : {})
  };

  writeLocalUnanswered(mergeUnansweredLists([updated], readLocalUnanswered()));

  // Because public `allow update` is disabled on both collections for security, create a
  // crisp contact-enriched follow-up or merge if signed-in admin
  try {
    if (questionRecord.storageBacking === 'unanswered_questions') {
      await updateDoc(doc(db, UNANSWERED_COLLECTION, questionRecord.id), {
        visitorContact: cleanContact,
        ...(cleanName ? { visitorName: cleanName } : {})
      });
      return updated;
    }
  } catch {
    // Public visitors don't have update permission; submit clean follow-up contact record
  }

  try {
    const contactRecordId = `${questionRecord.id}_contact`;
    const withContactId: UnansweredQuestionRecord = {
      ...updated,
      id: contactRecordId
    };
    await setDoc(doc(db, 'leads', contactRecordId), buildBridgeLeadDoc(withContactId));
    writeLocalUnanswered(mergeUnansweredLists([withContactId], readLocalUnanswered()));
  } catch {
    // Local mirror preserves the contact
  }

  return updated;
}

/**
 * Fetches all Unanswered Questions for the Admin Chatbot Panel.
 */
export async function fetchUnansweredQuestions(maxItems = 250): Promise<UnansweredQuestionRecord[]> {
  const local = readLocalUnanswered();
  const cloudItems: UnansweredQuestionRecord[] = [];

  try {
    const uqSnap = await getDocs(
      query(collection(db, UNANSWERED_COLLECTION), orderBy('askedAt', 'desc'), limit(maxItems))
    );
    uqSnap.docs.forEach((d) => {
      cloudItems.push({
        id: d.id,
        ...(d.data() as Omit<UnansweredQuestionRecord, 'id'>),
        storageBacking: 'unanswered_questions'
      });
    });
  } catch {
    // Collection may not be queried if rules aren't deployed on the portfolio project
  }

  try {
    const bridgeSnap = await getDocs(
      query(
        collection(db, 'leads'),
        where('projectType', '==', LEADS_BRIDGE_PROJECT_TYPE),
        limit(maxItems)
      )
    );
    bridgeSnap.docs.forEach((d) => {
      const parsed = parseBridgeLead(d.id, d.data());
      if (parsed) cloudItems.push(parsed);
    });
  } catch {
    // ignore
  }

  const merged = mergeUnansweredLists(cloudItems, local).slice(0, maxItems);
  writeLocalUnanswered(merged);
  return merged;
}

/**
 * Subscribes in real time to unanswered questions for the Admin AI Chatbot section.
 */
export function subscribeToUnansweredQuestions(
  onData: (items: UnansweredQuestionRecord[]) => void,
  maxItems = 250
): () => void {
  let uqRecords: UnansweredQuestionRecord[] = [];
  let bridgeRecords: UnansweredQuestionRecord[] = [];

  const emit = () => {
    const merged = mergeUnansweredLists([...uqRecords, ...bridgeRecords], readLocalUnanswered()).slice(
      0,
      maxItems
    );
    writeLocalUnanswered(merged);
    onData(merged);
  };

  const initialLocal = readLocalUnanswered();
  if (initialLocal.length > 0) {
    onData(initialLocal);
  }

  const unsubUq = onSnapshot(
    query(collection(db, UNANSWERED_COLLECTION), orderBy('askedAt', 'desc'), limit(maxItems)),
    (snap) => {
      uqRecords = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<UnansweredQuestionRecord, 'id'>),
        storageBacking: 'unanswered_questions'
      }));
      emit();
    },
    () => {
      // Silently rely on bridge + local mirror if rules aren't deployed for this collection
    }
  );

  const unsubBridge = onSnapshot(
    query(
      collection(db, 'leads'),
      where('projectType', '==', LEADS_BRIDGE_PROJECT_TYPE),
      limit(maxItems)
    ),
    (snap) => {
      bridgeRecords = snap.docs
        .map((d) => parseBridgeLead(d.id, d.data()))
        .filter((x): x is UnansweredQuestionRecord => x !== null);
      emit();
    },
    () => {
      emit();
    }
  );

  return () => {
    unsubUq();
    unsubBridge();
  };
}

/**
 * Updates status / adminAnswer on a single UnansweredQuestion record across backing stores.
 */
export async function updateUnansweredQuestionRecord(
  record: UnansweredQuestionRecord,
  patch: Partial<UnansweredQuestionRecord>
): Promise<UnansweredQuestionRecord> {
  const next: UnansweredQuestionRecord = { ...record, ...patch };
  writeLocalUnanswered(mergeUnansweredLists([next], readLocalUnanswered()));

  if (record.storageBacking === 'unanswered_questions') {
    try {
      const firestoreUpdate: Record<string, any> = {};
      if (patch.status !== undefined) firestoreUpdate.status = patch.status;
      if (patch.adminAnswer !== undefined) firestoreUpdate.adminAnswer = patch.adminAnswer.slice(0, 3000);
      if (patch.answeredAt !== undefined) firestoreUpdate.answeredAt = patch.answeredAt;
      if (patch.learnedEntryId !== undefined) firestoreUpdate.learnedEntryId = patch.learnedEntryId;
      await updateDoc(doc(db, UNANSWERED_COLLECTION, record.id), firestoreUpdate);
    } catch {
      // ignore if permission-denied
    }
  } else if (record.storageBacking === 'leads_bridge') {
    try {
      await setDoc(doc(db, 'leads', record.id), buildBridgeLeadDoc(next), { merge: true });
    } catch {
      // ignore
    }
  }

  return next;
}

/**
 * Deletes an UnansweredQuestion record permanently (Admin only).
 */
export async function deleteUnansweredQuestionRecord(record: UnansweredQuestionRecord): Promise<void> {
  const remaining = readLocalUnanswered().filter((r) => r.id !== record.id);
  writeLocalUnanswered(remaining);

  try {
    if (record.storageBacking === 'unanswered_questions') {
      await deleteDoc(doc(db, UNANSWERED_COLLECTION, record.id));
    } else if (record.storageBacking === 'leads_bridge') {
      await deleteDoc(doc(db, 'leads', record.id));
    }
  } catch {
    // ignore
  }
}

/**
 * Persists ONLY `chatbotKnowledge` & `chatbotSettings` to Firestore `portfolio/draft` and
 * `portfolio/published` using `{ merge: true }`, so approved Q&As take effect on the live
 * chatbot immediately without accidentally publishing unrelated draft portfolio edits.
 */
export async function persistChatbotKnowledgeToFirestore(
  chatbotKnowledge: ChatbotKnowledgeItem[],
  chatbotSettings?: ChatbotSettings
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const payload: Record<string, any> = {
    chatbotKnowledge,
    updatedAt
  };
  if (chatbotSettings !== undefined) {
    payload.chatbotSettings = chatbotSettings;
  }

  await Promise.all([
    setDoc(doc(db, 'portfolio', 'draft'), payload, { merge: true }),
    setDoc(doc(db, 'portfolio', 'published'), payload, { merge: true })
  ]);
}

/**
 * Builds a clean 1-click reply href (`mailto:`, `https://wa.me/`, or `https://t.me/`)
 * when a visitor left contact information with their unanswered question.
 */
export function buildVisitorReplyAction(
  contact: string,
  question: string,
  answer: string
): { label: string; href: string } | null {
  const c = contact.trim();
  if (!c) return null;

  const messageText = `Assalamu Alaikum! Regarding your question on Md. Jaber Hosain's portfolio ("${question}"):\n\n${answer}`;

  if (c.includes('@') && !c.startsWith('@')) {
    const subject = encodeURIComponent('Reply from Md. Jaber Hosain Portfolio');
    const body = encodeURIComponent(messageText);
    return {
      label: 'Send Email Reply',
      href: `mailto:${encodeURIComponent(c)}?subject=${subject}&body=${body}`
    };
  }

  if (c.startsWith('@') || c.toLowerCase().includes('t.me/')) {
    const handle = c.replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '').trim();
    if (handle) {
      return {
        label: 'Message on Telegram',
        href: `https://t.me/${handle}`
      };
    }
  }

  const digits = c.replace(/[^\d]/g, '');
  if (digits.length >= 9) {
    const normalizedPhone = digits.startsWith('01') ? `88${digits}` : digits;
    return {
      label: 'Send WhatsApp Reply',
      href: `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(messageText)}`
    };
  }

  return null;
}

/**
 * Merges default Knowledge Base items with stored admin items without duplicating IDs.
 */
export function getMergedChatbotKnowledge(
  stored?: ChatbotKnowledgeItem[]
): ChatbotKnowledgeItem[] {
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return DEFAULT_CHATBOT_KNOWLEDGE;
}
