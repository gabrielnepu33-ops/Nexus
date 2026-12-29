import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

export interface GoogleDriveUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let isSigningIn = false;
// Token mantido exclusivamente em memória (nunca salvo em localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

function ensureFirebaseAuth(): Auth {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  return authInstance;
}

function createDriveProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function toDriveUser(user: User): GoogleDriveUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

export function initGoogleAuth(
  onAuthSuccess: (user: GoogleDriveUser, accessToken: string) => void,
  onAuthCleared: (signedInUser: GoogleDriveUser | null) => void
): () => void {
  try {
    const auth = ensureFirebaseAuth();
    return onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        if (cachedAccessToken) {
          onAuthSuccess(toDriveUser(user), cachedAccessToken);
        } else if (!isSigningIn) {
          cachedAccessToken = null;
          onAuthCleared(toDriveUser(user));
        }
      } else {
        cachedAccessToken = null;
        onAuthCleared(null);
      }
    });
  } catch {
    onAuthCleared(null);
    return () => {};
  }
}

export async function signInWithGoogleDrive(): Promise<{
  user: GoogleDriveUser;
  accessToken: string;
} | null> {
  const auth = ensureFirebaseAuth();
  const provider = createDriveProvider();
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Drive access token.');
    }
    cachedAccessToken = credential.accessToken;
    return {
      user: toDriveUser(result.user),
      accessToken: cachedAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearDriveAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  try {
    const auth = ensureFirebaseAuth();
    await auth.signOut();
  } catch {
    // Token já limpo em memória.
  }
}
