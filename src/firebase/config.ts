import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, Auth, User } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
  ReCaptchaEnterpriseProvider,
  CustomProvider,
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

// Initialize Firebase Auth
export const auth: Auth = getAuth(app);

// Initialize Cloud Firestore
export const db: Firestore = getFirestore(app);

// Bridge Chrome Prompt API to Firebase AI Logic LanguageModel provider
if (typeof window !== 'undefined') {
  try {
    const hasPromptMethods = (obj: unknown): boolean => {
      if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) return false;
      const candidate = obj as Record<string, unknown>;
      return (
        typeof candidate.availability === 'function' ||
        typeof candidate.capabilities === 'function' ||
        typeof candidate.create === 'function'
      );
    };

    // Preserve raw native LanguageModel before defining our bridge only if it has methods
    const rawLM = (window as unknown as { LanguageModel?: unknown }).LanguageModel;
    if (
      rawLM &&
      !(rawLM as { __isAivarionBridge?: boolean }).__isAivarionBridge &&
      hasPromptMethods(rawLM)
    ) {
      (window as unknown as { _rawLanguageModel?: unknown })._rawLanguageModel = rawLM;
    }

    const getNativePromptAPI = () => {
      // 1. Direct Chrome Prompt API on window.ai (Standard Chrome Desktop implementation)
      // @ts-expect-error - Chrome Built-in AI Prompt API
      const aiApi = window.ai?.languageModel;
      if (hasPromptMethods(aiApi)) return aiApi;

      // 2. Saved raw LanguageModel IF it implements prompt methods
      const savedRaw = (window as unknown as { _rawLanguageModel?: unknown })._rawLanguageModel;
      if (hasPromptMethods(savedRaw)) return savedRaw;

      // 3. Current window.LanguageModel if not our bridge and implements prompt methods
      const currentLM = (window as unknown as { LanguageModel?: unknown }).LanguageModel;
      if (
        currentLM &&
        !(currentLM as { __isAivarionBridge?: boolean }).__isAivarionBridge &&
        hasPromptMethods(currentLM)
      ) {
        return currentLM;
      }

      // 4. ChromeAI global (some Chromium builds)
      const chromeAI = (window as unknown as { ChromeAI?: { languageModel?: unknown } }).ChromeAI?.languageModel;
      if (hasPromptMethods(chromeAI)) return chromeAI;

      // 5. Fallback to aiApi or savedRaw
      return (
        (window as unknown as { ai?: { languageModel?: unknown } }).ai?.languageModel ||
        savedRaw ||
        null
      );
    };

    const bridge = {
      __isAivarionBridge: true,

      // 1. availability matching @firebase/ai Availability enum ('available' | 'downloadable' | 'downloading' | 'unavailable')
      availability: async (options?: Record<string, unknown>) => {
        try {
          const nativeLM = getNativePromptAPI();
          if (nativeLM) {
            if (typeof nativeLM.availability === 'function') {
              // Try direct availability first without multimodal restrictions.
              // Chrome Gemini Nano on Desktop is text-only; passing { expectedInputs: [{ type: 'image' }] }
              // will cause Chrome to reject availability as 'unavailable'.
              let avail;
              try {
                avail = await nativeLM.availability();
              } catch {
                avail = await nativeLM.availability(options);
              }
              if (avail === 'readily' || avail === 'available') return 'available';
              if (avail === 'after-download' || avail === 'downloadable') return 'downloadable';
              if (avail === 'downloading') return 'downloading';
              return 'unavailable';
            }
            if (typeof nativeLM.capabilities === 'function') {
              const cap = await nativeLM.capabilities(options);
              if (cap?.available === 'readily' || cap?.available === 'available') return 'available';
              if (cap?.available === 'after-download' || cap?.available === 'downloadable') return 'downloadable';
              if (cap?.available === 'downloading') return 'downloading';
              return 'unavailable';
            }
          }
        } catch (err) {
          console.warn('LanguageModel.availability bridge note:', err);
        }
        return 'unavailable';
      },

      // 2. capabilities for direct callers
      capabilities: async (options?: Record<string, unknown>) => {
        const nativeLM = getNativePromptAPI();
        if (nativeLM && typeof nativeLM.availability === 'function') {
          const avail = await nativeLM.availability(options);
          return { available: avail };
        }
        if (nativeLM && typeof nativeLM.capabilities === 'function') {
          return nativeLM.capabilities(options);
        }
        return { available: 'unavailable' };
      },

      // 3. create session with monitor progress and contents adapter
      create: async (options?: Record<string, unknown>) => {
        const nativeLM = getNativePromptAPI();
        if (!nativeLM || typeof nativeLM.create !== 'function') {
          throw new Error('Chrome Prompt API is not available on this device.');
        }
        let session;
        try {
          session = await nativeLM.create(options);
        } catch {
          // If native Chrome Prompt API rejects SDK-specific properties (e.g. expectedInputs), retry with standard options
          const cleanOpts: Record<string, unknown> = {};
          if (options?.monitor) cleanOpts.monitor = options.monitor;
          if (options?.signal) cleanOpts.signal = options.signal;
          if (options?.systemPrompt) cleanOpts.systemPrompt = options.systemPrompt;
          if (options?.temperature !== undefined) cleanOpts.temperature = options.temperature;
          if (options?.topK !== undefined) cleanOpts.topK = options.topK;
          session = await nativeLM.create(cleanOpts);
        }
        return {
          ...session,
          // Adapts @firebase/ai format (array of { role, content }) or string to native prompt
          prompt: async (contents: unknown, promptOptions?: Record<string, unknown>) => {
            let promptText = '';
            if (typeof contents === 'string') {
              promptText = contents;
            } else if (Array.isArray(contents)) {
              promptText = contents
                .map((m) => {
                  if (typeof m === 'string') return m;
                  if (typeof m?.content === 'string') return m.content;
                  if (Array.isArray(m?.content)) {
                    return m.content
                      .map((p: Record<string, unknown>) => {
                        if (typeof p === 'string') return p;
                        if (typeof p?.value === 'string') return p.value;
                        if (typeof p?.text === 'string') return p.text;
                        return '';
                      })
                      .join('');
                  }
                  if (Array.isArray((m as Record<string, unknown>)?.parts)) {
                    return ((m as Record<string, unknown>).parts as Array<Record<string, unknown>>)
                      .map((p) => (typeof p?.text === 'string' ? p.text : typeof p?.value === 'string' ? p.value : ''))
                      .join('');
                  }
                  if (typeof m?.value === 'string') return m.value;
                  if (typeof m?.text === 'string') return m.text;
                  return String(m?.content || '');
                })
                .join('\n\n');
            } else {
              promptText = String(contents || '');
            }

            try {
              if (promptOptions !== undefined) {
                return await session.prompt(promptText, promptOptions);
              }
              return await session.prompt(promptText);
            } catch {
              if (promptOptions !== undefined) {
                return await session.prompt(contents, promptOptions);
              }
              return await session.prompt(contents);
            }
          },
          destroy: () => session.destroy?.(),
        };
      },
    };

    try {
      Object.defineProperty(window, 'LanguageModel', {
        value: bridge,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } catch {
      try {
        // @ts-expect-error - fallback assignment
        window.LanguageModel = bridge;
      } catch {
        // Keep native if read-only
      }
    }
  } catch (bridgeErr) {
    console.warn('LanguageModel bridge setup note:', bridgeErr);
  }
}

export function ensureLanguageModelBridge(): void {
  if (typeof window !== 'undefined') {
    const current = (window as unknown as { LanguageModel?: { __isAivarionBridge?: boolean } }).LanguageModel;
    if (!current || !current.__isAivarionBridge) {
      try {
        // @ts-expect-error - Chrome Built-in AI Prompt API
        const aiApi = window.ai?.languageModel;
        const bridge = {
          __isAivarionBridge: true,
          availability: async (options?: Record<string, unknown>) => {
            const api = (window as unknown as { ai?: { languageModel?: Record<string, unknown> } }).ai?.languageModel;
            if (api) {
              if (typeof api.availability === 'function') {
                try {
                  const avail = await (api.availability as Function)();
                  if (avail === 'readily' || avail === 'available') return 'available';
                  if (avail === 'after-download' || avail === 'downloadable') return 'downloadable';
                  if (avail === 'downloading') return 'downloading';
                  return 'unavailable';
                } catch {
                  const avail = await (api.availability as Function)(options);
                  if (avail === 'readily' || avail === 'available') return 'available';
                  if (avail === 'after-download' || avail === 'downloadable') return 'downloadable';
                  if (avail === 'downloading') return 'downloading';
                  return 'unavailable';
                }
              }
              if (typeof api.capabilities === 'function') {
                const cap = await (api.capabilities as Function)(options);
                if (cap?.available === 'readily' || cap?.available === 'available') return 'available';
                if (cap?.available === 'after-download' || cap?.available === 'downloadable') return 'downloadable';
                if (cap?.available === 'downloading') return 'downloading';
                return 'unavailable';
              }
            }
            return 'unavailable';
          },
          capabilities: async (options?: Record<string, unknown>) => {
            const api = (window as unknown as { ai?: { languageModel?: Record<string, unknown> } }).ai?.languageModel;
            if (api) {
              if (typeof api.availability === 'function') {
                const avail = await (api.availability as Function)(options);
                return { available: avail };
              }
              if (typeof api.capabilities === 'function') {
                return (api.capabilities as Function)(options);
              }
            }
            return { available: 'unavailable' };
          },
          create: async (options?: Record<string, unknown>) => {
            const api = (window as unknown as { ai?: { languageModel?: { create: Function } } }).ai?.languageModel;
            if (!api || typeof api.create !== 'function') {
              throw new Error('Chrome Prompt API is not available on this device.');
            }
            let session;
            try {
              session = await api.create(options);
            } catch {
              const cleanOpts: Record<string, unknown> = {};
              if (options?.monitor) cleanOpts.monitor = options.monitor;
              if (options?.signal) cleanOpts.signal = options.signal;
              if (options?.systemPrompt) cleanOpts.systemPrompt = options.systemPrompt;
              if (options?.temperature !== undefined) cleanOpts.temperature = options.temperature;
              if (options?.topK !== undefined) cleanOpts.topK = options.topK;
              session = await api.create(cleanOpts);
            }
            return {
              ...session,
              prompt: async (contents: unknown, promptOptions?: Record<string, unknown>) => {
                let promptText = '';
                if (typeof contents === 'string') {
                  promptText = contents;
                } else if (Array.isArray(contents)) {
                  promptText = contents
                    .map((m) => {
                      if (typeof m === 'string') return m;
                      if (typeof m?.content === 'string') return m.content;
                      if (Array.isArray(m?.content)) {
                        return m.content
                          .map((p: Record<string, unknown>) => {
                            if (typeof p === 'string') return p;
                            if (typeof p?.value === 'string') return p.value;
                            if (typeof p?.text === 'string') return p.text;
                            return '';
                          })
                          .join('');
                      }
                      if (Array.isArray((m as Record<string, unknown>)?.parts)) {
                        return ((m as Record<string, unknown>).parts as Array<Record<string, unknown>>)
                          .map((p) => (typeof p?.text === 'string' ? p.text : typeof p?.value === 'string' ? p.value : ''))
                          .join('');
                      }
                      if (typeof m?.value === 'string') return m.value;
                      if (typeof m?.text === 'string') return m.text;
                      return String(m?.content || '');
                    })
                    .join('\n\n');
                } else {
                  promptText = String(contents || '');
                }

                try {
                  if (promptOptions !== undefined) {
                    return await session.prompt(promptText, promptOptions);
                  }
                  return await session.prompt(promptText);
                } catch {
                  if (promptOptions !== undefined) {
                    return await session.prompt(contents, promptOptions);
                  }
                  return await session.prompt(contents);
                }
              },
              destroy: () => session.destroy?.(),
            };
          },
        };

        try {
          Object.defineProperty(window, 'LanguageModel', {
            value: bridge,
            writable: true,
            configurable: true,
            enumerable: true,
          });
        } catch {
          (window as unknown as { LanguageModel?: unknown }).LanguageModel = bridge;
        }
      } catch (e) {
        console.warn('ensureLanguageModelBridge error:', e);
      }
    }
  }
}

// Initialize Firebase App Check
export let appCheck: AppCheck | null = null;

if (typeof window !== 'undefined') {
  const rawDebugToken = import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN;
  const cleanDebugToken =
    typeof rawDebugToken === 'string'
      ? rawDebugToken.replace(/^["']|["']$/g, '').trim()
      : undefined;

  const rawSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
  const cleanSiteKey =
    typeof rawSiteKey === 'string'
      ? rawSiteKey.replace(/^["']|["']$/g, '').trim()
      : undefined;

  const isRealRecaptchaKey =
    !!cleanSiteKey &&
    cleanSiteKey.startsWith('6L') &&
    cleanSiteKey.length >= 30;

  // 1. If a real reCAPTCHA site key is present, initialize with reCAPTCHA provider
  if (isRealRecaptchaKey) {
    try {
      const providerType = import.meta.env.VITE_FIREBASE_APP_CHECK_PROVIDER || 'recaptcha-v3';
      const provider =
        providerType === 'enterprise'
          ? new ReCaptchaEnterpriseProvider(cleanSiteKey)
          : new ReCaptchaV3Provider(cleanSiteKey);

      appCheck = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn('ReCaptcha provider initialization note:', err);
    }
  }

  // 2. If a registered debug token is configured, use CustomProvider debug exchange
  if (!appCheck && cleanDebugToken && cleanDebugToken !== 'false') {
    try {
      // @ts-expect-error - App Check debug token on window
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = cleanDebugToken;

      const provider = new CustomProvider({
        getToken: async () => {
          try {
            const endpoint = `https://firebaseappcheck.googleapis.com/v1/projects/${firebaseConfig.projectId}/apps/${firebaseConfig.appId}:exchangeDebugToken?key=${firebaseConfig.apiKey}`;
            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ debugToken: cleanDebugToken }),
            });
            if (!res.ok) {
              const errBody = await res.text();
              throw new Error(`Debug token exchange failed (${res.status}): ${errBody}`);
            }
            const data = await res.json();
            const ttlSeconds = parseInt(data.ttl, 10) || 3600;
            return {
              token: data.token,
              expireTimeMillis: Date.now() + ttlSeconds * 1000,
            };
          } catch (exchangeErr) {
            console.warn('App Check debug token exchange note:', exchangeErr);
            throw exchangeErr;
          }
        },
      });

      appCheck = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn('App Check custom debug provider initialization note:', err);
    }
  }
}

// Initialize Firebase AI Logic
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
