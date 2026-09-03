import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { app } from './firebase';

export const auth = getAuth(app);

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file'
];

const provider = new GoogleAuthProvider();
SCOPES.forEach(scope => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

let isSigningIn = false;

// Initialize cached token from localStorage if valid (less than 55 mins old)
const getInitialToken = () => {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    const savedTime = localStorage.getItem('hc_google_access_token_time');
    const savedToken = localStorage.getItem('hc_google_access_token');
    if (savedTime && savedToken) {
      if (Date.now() - parseInt(savedTime, 10) < 55 * 60 * 1000) {
        return savedToken;
      }
    }
  } catch (e) {
    // Ignore storage errors
  }
  return null;
};
let cachedAccessToken: string | null = getInitialToken();

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google OAuth access token');
    }

    setCachedAccessToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    if (error.code === 'auth/unauthorized-domain') {
      alert(`Firebase Auth Error: The domain ${window.location.hostname} is not authorized.\n\nTo fix this for the live version, please add this domain to the Authorized Domains list in your Firebase Console -> Authentication -> Settings.`);
    } else if (error.code === 'auth/popup-closed-by-user') {
      console.log('Popup closed by user.');
    } else {
      alert(`Sign-in failed: ${error.message}\n\nIf you are on the live version, please ensure the domain ${window.location.hostname} is added to your Firebase Auth Authorized Domains.`);
    }
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  try {
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      if (token) {
        localStorage.setItem('hc_google_access_token', token);
        localStorage.setItem('hc_google_access_token_time', Date.now().toString());
      } else {
        localStorage.removeItem('hc_google_access_token');
        localStorage.removeItem('hc_google_access_token_time');
      }
    }
  } catch (e) {
    // Ignore storage errors
  }
};

export const logout = async () => {
  await signOut(auth);
  setCachedAccessToken(null);
};
