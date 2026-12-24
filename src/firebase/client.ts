import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  inMemoryPersistence,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import previewConfig from '../../firebase-applet-config.json';

// BEFORE GITHUB SYNC: Real production Firebase config must come from .env (see .env.example).
// In AI Studio preview, falls back cleanly to the preview sandbox config.
const env = import.meta.env ?? ({} as Record<string, string | undefined>);

const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY || previewConfig.apiKey || 'YOUR_KEY_HERE',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || previewConfig.authDomain || 'YOUR_PROJECT.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || previewConfig.projectId || 'YOUR_PROJECT_ID',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || previewConfig.storageBucket || 'YOUR_PROJECT.appspot.com',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || previewConfig.messagingSenderId || 'YOUR_SENDER_ID',
  appId: env.VITE_FIREBASE_APP_ID || previewConfig.appId || 'YOUR_APP_ID',
};

const firestoreDatabaseId =
  env.VITE_FIREBASE_DATABASE_ID || previewConfig.firestoreDatabaseId || '(default)';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firestoreDatabaseId);

// Omit browserPopupRedirectResolver because this app does not use popup/redirect OAuth.
// With getAuth(app), Firebase attaches the resolver and proactively pings /__/auth/iframe
// on mobile browsers and Safari, rejecting with auth/network-request-failed in restricted previews.
function createAuthInstance(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        inMemoryPersistence,
      ],
    });
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'auth/already-initialized') {
      return getAuth(app);
    }
    throw err;
  }
}

export const auth = createAuthInstance();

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
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerIds?: string[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerIds:
        auth.currentUser?.providerData?.map((provider) => provider.providerId) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Production launch note (when TEST_BUILD = false):
 * Enable Phone Auth / Passkey + server-side Firebase Custom Claims (admin: true)
 * assigned to the authorized UIDs via Admin SDK / Cloud Function.
 */
export async function checkServerAdminClaim(user: User | null): Promise<boolean> {
  if (!user) return false;
  try {
    const tokenResult = await user.getIdTokenResult(true);
    return tokenResult.claims.admin === true;
  } catch {
    return false;
  }
}

export function generateRandomSalt(byteLength = 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPinSha256(pin: string, salt = ''): Promise<string> {
  const payload = new TextEncoder().encode(`${salt}${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}
