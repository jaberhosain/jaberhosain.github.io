import { initializeApp, getApps } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signInWithPopup, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  setPersistence,
  browserLocalPersistence
} from 'firebase/auth';
import { 
  initializeFirestore,
  getFirestore, 
  doc, 
  getDocFromServer,
  type Firestore 
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import workspaceOAuthConfig from '../../firebase-applet-config.json';

// Original provisioned Firebase project holding all published portfolio data, media, leads & admin auth.
// When Google Workspace OAuth updates `firebase-applet-config.json` to a separate OAuth project without
// `firestoreDatabaseId`, keep the primary app pinned to the portfolio Firestore project so live content
// and uploaded photos never disappear.
const PORTFOLIO_FIREBASE_FALLBACK = {
  projectId: 'feisty-aegis-148x0',
  appId: '1:142615067158:web:11dc09442f3e859efcd337',
  apiKey: 'AIzaSyDwtjih37v9c2fkvu4bYlp3KqJVICKbFuk',
  authDomain: 'feisty-aegis-148x0.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-a32c5f2f-be5a-4739-9992-ab7827b0449a',
  storageBucket: 'feisty-aegis-148x0.firebasestorage.app',
  messagingSenderId: '142615067158'
};

const rawConfig = workspaceOAuthConfig as Omit<
  typeof PORTFOLIO_FIREBASE_FALLBACK,
  'firestoreDatabaseId'
> & {
  firestoreDatabaseId?: string;
  oAuthClientId?: string;
};

export const activeFirestoreConfig: typeof PORTFOLIO_FIREBASE_FALLBACK =
  rawConfig.firestoreDatabaseId
    ? {
        ...rawConfig,
        firestoreDatabaseId: rawConfig.firestoreDatabaseId
      }
    : PORTFOLIO_FIREBASE_FALLBACK;

const app =
  getApps().find((a) => a.name === '[DEFAULT]') ||
  initializeApp(activeFirestoreConfig);

// Secondary named app exclusively for Google Workspace OAuth (Google Sheets) when hosted on a separate project
const workspaceApp =
  rawConfig.projectId === activeFirestoreConfig.projectId
    ? app
    : getApps().find((a) => a.name === 'workspace-sheets-oauth') ||
      initializeApp(workspaceOAuthConfig, 'workspace-sheets-oauth');

// Export single Firestore instance with long-polling enabled to eliminate stalled WebChannel streams
export const db: Firestore = (() => {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        useFetchStreams: false,
      } as any,
      activeFirestoreConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, activeFirestoreConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);
export const workspaceOAuthAuth = getAuth(workspaceApp);

// Explicitly lock in browserLocalPersistence so admin sessions survive page refreshes and browser restarts
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('[Firebase Auth] Persistence initialization note:', err);
});

export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Initial connection test
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'portfolio', 'published'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or starting up.');
    }
  }
}

testConnection();

export { 
  signInWithPopup, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
};
