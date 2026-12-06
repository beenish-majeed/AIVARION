import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, Auth, User } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
  ReCaptchaEnterpriseProvider,
  AppCheck,
} from 'firebase/app-check';
import { getAI, GoogleAIBackend, AI } from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'mock_dev_key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'aivarion-dev.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'aivarion-dev',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'aivarion-dev.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789012',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456789012:web:mockdev123456',
};

// Check if Firebase configuration is provided with real project credentials
export const isFirebaseConfigured = (): boolean => {
  const key = import.meta.env.VITE_FIREBASE_API_KEY;
  return (
    !!key &&
    key !== 'mock_dev_key' &&
    key !== 'mock_dev_api_key' &&
    key !== 'your_firebase_api_key_here' &&
    !key.startsWith('mock_')
  );
};

// Initialize Firebase App
export const app: FirebaseApp = !getApps().length
  ? initializeApp(firebaseConfig)
  : getApp();

// Initialize Firebase App Check BEFORE other Firebase services (Auth, Firestore, AI Logic)
const GLOBAL_APP_CHECK_KEY = '__aivarion_firebase_app_check__';
const globalStore = globalThis as unknown as Record<string, AppCheck | undefined>;

export let appCheck: AppCheck | null = globalStore[GLOBAL_APP_CHECK_KEY] ?? null;

if (typeof window !== 'undefined' && !appCheck) {
  const rawSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
  const cleanSiteKey =
    typeof rawSiteKey === 'string'
      ? rawSiteKey.replace(/^["']|["']$/g, '').trim()
      : undefined;

  const isRealRecaptchaKey =
    !!cleanSiteKey &&
    cleanSiteKey.startsWith('6L') &&
    cleanSiteKey.length >= 30;

  // Development-only debug token activation (tree-shaken out of production builds).
  // Must be set on `self` BEFORE calling initializeAppCheck so the Firebase SDK
  // natively uses its DebugProvider (supports boolean `true` or a registered UUID).
  let devDebugEnabled = false;
  if (import.meta.env.DEV) {
    const rawDebugToken = import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
    const cleanDebugToken =
      typeof rawDebugToken === 'string'
        ? rawDebugToken.replace(/^["']|["']$/g, '').trim()
        : undefined;

    if (cleanDebugToken === 'true') {
      // @ts-expect-error - Firebase App Check debug flag on self
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      devDebugEnabled = true;
    } else if (cleanDebugToken && cleanDebugToken !== 'false') {
      // @ts-expect-error - Firebase App Check debug token on self
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = cleanDebugToken;
      devDebugEnabled = true;
    }
  }

  if (isRealRecaptchaKey) {
    try {
      const providerType = (
        import.meta.env.VITE_FIREBASE_APP_CHECK_PROVIDER || 'enterprise'
      )
        .replace(/^["']|["']$/g, '')
        .trim()
        .toLowerCase();

      const provider =
        providerType === 'recaptcha-v3' || providerType === 'v3'
          ? new ReCaptchaV3Provider(cleanSiteKey)
          : new ReCaptchaEnterpriseProvider(cleanSiteKey);

      appCheck = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
      globalStore[GLOBAL_APP_CHECK_KEY] = appCheck;
    } catch (err) {
      console.warn('Firebase App Check initialization note:', err);
    }
  } else if (import.meta.env.DEV && devDebugEnabled) {
    try {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider('dev-debug-only-site-key'),
        isTokenAutoRefreshEnabled: true,
      });
      globalStore[GLOBAL_APP_CHECK_KEY] = appCheck;
    } catch (err) {
      console.warn('Firebase App Check debug initialization note:', err);
    }
  } else {
    console.info('Firebase App Check skipped: no valid reCAPTCHA site key configured.');
  }
}

// Initialize Firebase Auth (after App Check)
export const auth: Auth = getAuth(app);

// Initialize Cloud Firestore (after App Check)
export const db: Firestore = getFirestore(app);

// Initialize Firebase AI Logic (after App Check)
export let aiService: AI | null = null;
try {
  aiService = getAI(app, { backend: new GoogleAIBackend() });
} catch (err) {
  console.warn('Firebase AI Logic initialization note:', err);
}

// Helper to sign in anonymously
export const ensureAnonymousAuth = async (): Promise<User | null> => {
  if (!isFirebaseConfigured()) {
    return null;
  }
  try {
    if (auth.currentUser) {
      return auth.currentUser;
    }
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err) {
    console.warn('Anonymous sign-in not available in offline/unconfigured environment:', err);
    return null;
  }
};
