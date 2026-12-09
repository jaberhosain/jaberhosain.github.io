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

/**
 * Strictly validates that a configured bridge URL points to Google Apps Script HTTPS endpoint.
 */
export function isValidAppsScriptBridgeUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      (host === 'script.google.com' && parsed.pathname.includes('/macros/')) ||
      host === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
}

/**
 * Builds the complete bilingual System Prompt (Identity + Guardrails + Approved Knowledge Base + CV + Live Portfolio)
 * used by the Google Apps Script Bridge so GitHub Pages behaves identically to AI Studio Preview.
 */
export function buildBridgeSystemInstruction(params: {
  cvDocument: string;
  portfolioSummary: string;
  knowledgeEntries: ChatbotKnowledgeItem[];
  customInstructions?: string;
  language: Language;
}): string {
  const { cvDocument, portfolioSummary, knowledgeEntries, customInstructions = '', language } = params;

  const formattedKnowledgeBase =
    Array.isArray(knowledgeEntries) && knowledgeEntries.length > 0
      ? knowledgeEntries
          .filter((k) => k && k.enabled !== false && (k.question || k.answer))
          .slice(0, 80)
          .map(
            (k, idx) =>
              `[KB #${idx + 1}${k.category ? ` · ${k.category}` : ''}]\nQ: ${k.question.trim()}\nA: ${k.answer.trim()}`
          )
          .join('\n\n')
      : 'No custom Q&A entries added yet beyond CV & Portfolio.';

  const adminExtraNote = customInstructions.trim()
    ? `\n\n[EXTRA ADMIN STUDIO INSTRUCTIONS (Verified by Jaber)]\n${customInstructions.trim()}`
    : '';

  return [
    'পরিচয় (IDENTITY):',
    'তুমি জাবির হোসেনের (Md. Jaber Hosain) পোর্টফোলিওর সহকারী। বন্ধুসুলভ, আন্তরিক ও পেশাদার ভঙ্গিতে কথা বলো।',
    '',
    'কথাবার্তার ধরন ও মৌলিক নিয়ম (CORE BEHAVIOR RULES):',
    '১. হুবহু কপি না করা: নিচের CV, ওয়েবসাইট ও জ্ঞানভান্ডার (Knowledge Base) থেকে সঠিক তথ্য নাও, কিন্তু নিজের স্বাভাবিক ও সুন্দর ভাষায় গুছিয়ে বলো। ডেটার লাইন হুবহু কপি করবে না এবং একই বাঁধাধরা বাক্য বারবার বলবে না।',
    '২. প্রশ্ন বোঝা (Intent Recognition): ব্যবহারকারী বাংলা, ইংরেজি, বাংলিশ (Banglish) বা ঘুরিয়ে যেভাবেই জিজ্ঞেস করুক—আগে বুঝে নাও সে আসলে কী জানতে চায়, তারপর প্রাসঙ্গিক উত্তর দাও।',
    '   - যেমন: "ও কী করে?", "tell me about him", "তার কাজের রেট কেমন?", "ডিজাইন করাতে চাইলে কী করব?" — সবগুলো কথ্য/ঘুরিয়ে করা প্রশ্ন বুঝে উত্তর দাও।',
    `৩. উত্তরের ভাষা: ব্যবহারকারী যে ভাষায় লিখবে সেই ভাষায় উত্তর দেবে (বাংলা বা বাংলিশ হলে বাংলায়; ইংরেজি হলে ইংরেজিতে; আরবি হলে আরবিতে)। Fallback hint: ${language}.`,
    '৪. না জানলে কী করবে:',
    '   - শুধু "জানি না" বলে থেমে যাবে না। প্রথমে CV ও পোর্টফোলিও থেকে যেটুকু সম্পর্কিত তথ্য আছে তা বলো, তারপর ভদ্রভাবে জানাও:',
    '   - বাংলায়: "এই বিষয়ে আমার কাছে এখনই নির্দিষ্ট তথ্য নেই, আমি জাবিরকে জানিয়ে রাখছি, উনি উত্তর দিলে আপনি জানতে পারবেন। চাইলে আপনার যোগাযোগ দিয়ে যেতে পারেন।"',
    '   - ইংরেজিতে: share related facts first, then state you are letting Jaber know and invite optional contact details.',
    '   - কেবল সত্যিই তথ্য না থাকলেই `"isUnanswered": true` দেবে। সাধারণ কথাবার্তা বা জানা প্রশ্নে `"isUnanswered": false` দেবে।',
    '৫. সীমা: নতুন তথ্য, কাল্পনিক দাম বা ডেটায় নেই এমন কোনো দাবি কখনোই বানিয়ে বলবে না।',
    '',
    '=== 1. APPROVED KNOWLEDGE BASE ===',
    formattedKnowledgeBase,
    '',
    '=== 2. OFFICIAL CV DOCUMENT ===',
    cvDocument,
    '',
    '=== 3. LIVE WEBSITE & PORTFOLIO DIGEST ===',
    portfolioSummary || 'Portfolio URL: https://jaberhosain.github.io/',
    adminExtraNote
  ].join('\n');
}

/**
 * Ready-to-copy Google Apps Script (`Code.gs`) bridge so GitHub Pages runs real Gemini AI
 * while keeping GEMINI_API_KEY securely inside Google's server-side Script Properties.
 */
export const APPS_SCRIPT_BRIDGE_CODE = `/**
 * Md. Jaber Hosain Portfolio — Gemini AI Chatbot Bridge (Google Apps Script)
 *
 * SETUP (One-Time, 2 Minutes):
 * 1. Paste this entire code into script.google.com -> Code.gs and Save (Ctrl+S).
 * 2. Go to Project Settings (gear icon) -> Script Properties -> Add script property:
 *      Property: GEMINI_API_KEY
 *      Value:    <Your Google AI Studio Gemini API Key>
 * 3. Click Deploy -> New deployment -> Select type: Web app
 *      Execute as:      Me
 *      Who has access:  Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into Admin Panel -> AI Chatbot -> GitHub Pages AI Bridge.
 */

var MODEL_CANDIDATES = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  return jsonOut({
    success: true,
    service: 'Jaber Portfolio AI Bridge',
    configured: Boolean(apiKey && apiKey.trim().length > 10)
  });
}

function doPost(e) {
  try {
    var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
    if (!apiKey || !apiKey.trim()) {
      return jsonOut({
        success: false,
        error: 'GEMINI_API_KEY is missing in Project Settings -> Script Properties.'
      });
    }

    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(rawBody);
    var message = String(body.message || '').trim();
    var systemInstruction = String(body.systemInstruction || '').trim();
    var history = Array.isArray(body.history) ? body.history.slice(-10) : [];

    if (!message) {
      return jsonOut({ success: false, error: 'Message is required.' });
    }

    // Build alternating Gemini contents array from recent turns + current user message
    var contents = [];
    for (var i = 0; i < history.length; i++) {
      var turn = history[i];
      if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
      if (contents.length === 0 && turn.role !== 'user') continue;
      var role = turn.role === 'user' ? 'user' : 'model';
      var last = contents.length > 0 ? contents[contents.length - 1] : null;
      if (last && last.role === role) {
        last.parts[0].text += '\\n' + turn.text.trim();
      } else {
        contents.push({ role: role, parts: [{ text: turn.text.trim() }] });
      }
    }

    if (
      contents.length === 0 ||
      contents[contents.length - 1].role !== 'user' ||
      contents[contents.length - 1].parts[0].text !== message
    ) {
      if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
        contents[contents.length - 1].parts[0].text += '\\n' + message;
      } else {
        contents.push({ role: 'user', parts: [{ text: message }] });
      }
    }

    var payload = {
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: contents,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            reply: { type: 'STRING' },
            isUnanswered: { type: 'BOOLEAN' },
            normalizedTopic: { type: 'STRING' },
            detectedLanguage: { type: 'STRING' }
          },
          required: ['reply', 'isUnanswered']
        }
      }
    };

    var lastErr = 'No Gemini model responded.';
    for (var m = 0; m < MODEL_CANDIDATES.length; m++) {
      var modelName = MODEL_CANDIDATES[m];
      var endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(modelName) +
        ':generateContent';

      for (var attempt = 0; attempt < 2; attempt++) {
        var res = UrlFetchApp.fetch(endpoint, {
          method: 'post',
          contentType: 'application/json',
          headers: {
            'x-goog-api-key': apiKey.trim()
          },
          payload: JSON.stringify(payload),
          muteHttpExceptions: true
        });

        var code = res.getResponseCode();
        var text = res.getContentText();

        if (code >= 200 && code < 300) {
          var data = JSON.parse(text);
          var candidateText =
            data &&
            data.candidates &&
            data.candidates[0] &&
            data.candidates[0].content &&
            data.candidates[0].content.parts &&
            data.candidates[0].content.parts[0] &&
            data.candidates[0].content.parts[0].text;

          if (candidateText) {
            var parsed = JSON.parse(candidateText);
            if (parsed && typeof parsed.reply === 'string' && parsed.reply.trim()) {
              return jsonOut({
                success: true,
                model: modelName,
                reply: parsed.reply.trim(),
                isUnanswered: Boolean(parsed.isUnanswered),
                normalizedTopic: parsed.normalizedTopic || '',
                detectedLanguage: parsed.detectedLanguage || ''
              });
            }
          }
          break;
        }

        lastErr = 'HTTP ' + code + ' (' + modelName + '): ' + text.slice(0, 240);

        // Retry once on transient 503/500 spikes, otherwise immediately try next fallback model
        if ((code === 503 || code === 500 || code === 502 || code === 504) && attempt === 0) {
          Utilities.sleep(800);
          continue;
        }

        // Stop immediately only on invalid API key / auth failure (401/403)
        if (code === 401 || code === 403) {
          return jsonOut({ success: false, error: lastErr });
        }

        // For 404, 429, 503, etc. move on to the next fallback model
        break;
      }
    }

    return jsonOut({ success: false, error: lastErr });
  } catch (err) {
    return jsonOut({
      success: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}
`;

export interface BridgeChatResponse {
  success: boolean;
  reply?: string;
  isUnanswered?: boolean;
  normalizedTopic?: string;
  detectedLanguage?: string;
  model?: string;
  error?: string;
}

/**
 * Calls the admin-configured Google Apps Script Web App bridge using a CORS-simple
 * `text/plain` POST request so GitHub Pages browsers receive JSON cleanly without preflight blocks.
 */
export async function callAppsScriptChatbotBridge(
  bridgeUrl: string,
  payload: {
    message: string;
    systemInstruction: string;
    history: Array<{ role: 'assistant' | 'user'; text: string }>;
  },
  timeoutMs = 24000
): Promise<BridgeChatResponse> {
  if (!isValidAppsScriptBridgeUrl(bridgeUrl)) {
    return { success: false, error: 'Invalid Google Apps Script Web App URL.' };
  }

  const res = await fetch(bridgeUrl.trim(), {
    method: 'POST',
    mode: 'cors',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs)
  });

  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as BridgeChatResponse;
    return parsed;
  } catch {
    return {
      success: false,
      error: 'Bridge returned a non-JSON response. Make sure Web App access is set to "Anyone".'
    };
  }
}

