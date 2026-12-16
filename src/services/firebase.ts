import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

const sheetsGoogleProvider = new GoogleAuthProvider();
sheetsGoogleProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
sheetsGoogleProvider.setCustomParameters({
  prompt: 'consent select_account',
});

// Access token kept strictly in memory (never localStorage/sessionStorage)
let inMemorySheetsToken: string | null = null;
let isSigningIn = false;

export const getSheetsAccessToken = (): string | null => inMemorySheetsToken;

export const setSheetsAccessToken = (token: string | null) => {
  inMemorySheetsToken = token;
};

export const signInBasicGoogle = async (): Promise<{
  user: User;
  sheetsToken: string | null;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, basicGoogleProvider);
    // Basic sign-in does not include the spreadsheets scope; keep sheetsToken null
    // so Direct Sheets Sync explicitly prompts for spreadsheets permission.
    inMemorySheetsToken = null;
    return {
      user: result.user,
      sheetsToken: null,
    };
  } finally {
    isSigningIn = false;
  }
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  sheetsToken: string | null;
}> => {
  try {
    isSigningIn = true;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    provider.setCustomParameters(
      auth.currentUser?.email
        ? { prompt: 'consent', login_hint: auth.currentUser.email }
        : { prompt: 'consent select_account' }
    );
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    inMemorySheetsToken = credential?.accessToken ?? null;
    return {
      user: result.user,
      sheetsToken: inMemorySheetsToken,
    };
  } finally {
    isSigningIn = false;
  }
};

export const signOutUser = async () => {
  inMemorySheetsToken = null;
  await signOut(auth);
};

export const subscribeToAuth = (
  onChange: (user: User | null, isSigningInNow: boolean) => void
) => {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      inMemorySheetsToken = null;
    }
    onChange(user, isSigningIn);
  });
};

// Startup Firestore connection check per error-handling-and-sdk.md
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore connection offline: please verify Firebase configuration.');
    }
  }
}
testConnection();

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
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
