import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';

const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();

export const isFirebaseConfigured = Boolean(apiKey);

const firebaseConfig = {
  apiKey: apiKey || 'unconfigured',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'olaf-alola14.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'olaf-alola14',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'olaf-alola14.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '332366099975',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:332366099975:web:2a2fd62733f08a361b9ca2',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-F75HNRCBKN',
};

const databaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID || undefined;

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  { experimentalAutoDetectLongPolling: true },
  databaseId,
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined' && isFirebaseConfigured && firebaseConfig.measurementId) {
  void isAnalyticsSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      analytics = null;
    });
}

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', errInfo.operationType, errInfo.path, rawMessage);
  throw new Error(
    rawMessage.includes('Quota exceeded')
      ? 'Daily database limit reached. Please try again after midnight Pacific.'
      : rawMessage.includes('permission-denied') || rawMessage.includes('PERMISSION_DENIED')
        ? 'You do not have permission to perform this action. Please make sure your email is verified and you are signed into the right account.'
        : 'Could not sync with the server right now. Please try again.',
  );
}

async function testConnection(): Promise<void> {
  if (!isFirebaseConfigured) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const errObj = error as { code?: string; message?: string };
    const code = errObj?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    if (
      code === 'permission-denied' ||
      msg.includes('permission-denied') ||
      msg.includes('PERMISSION_DENIED')
    ) {
      return;
    }
    if (code === 'unavailable' || msg.includes('the client is offline')) {
      console.warn('Firestore connection check paused (transient network/proxy state):', code || 'offline');
      return;
    }
    console.warn('Firestore startup check notice:', code || msg);
  }
}

void testConnection();
