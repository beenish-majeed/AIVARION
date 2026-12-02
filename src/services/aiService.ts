import {
  aiService,
  isFirebaseConfigured,
  ensureAnonymousAuth,
} from '../firebase/config';
import {
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
} from 'firebase/ai';
import {
  AIMode,
  DeviceModelStatus,
  InferenceSourceType,
  ChatMessage,
  ContextTurn,
  CloudErrorInfo,
} from '../types';

export type { ContextTurn, CloudErrorInfo };

export interface AIResponseResult {
  text: string;
  inferenceSource: InferenceSourceType;
  modeUsed: AIMode;
}

export interface DeviceAvailabilityInfo {
  status: DeviceModelStatus;
  statusLabel: 'READY' | 'NEEDS DOWNLOAD' | 'DOWNLOADING' | 'UNAVAILABLE' | 'UNKNOWN';
  rawStatus?: string;
  downloadProgress?: number;
  engineName: string;
  details: string;
}

// Detect Chrome Desktop 139 or newer
export function isChromeDesktop139OrNewer(): {
  isChrome: boolean;
  isVersion139Plus: boolean;
  version?: number;
} {
  if (typeof navigator === 'undefined') {
    return { isChrome: false, isVersion139Plus: false };
  }
  const ua = navigator.userAgent;
  const chromeMatch = /Chrome\/([0-9]+)/.exec(ua);
  if (!chromeMatch) {
    return { isChrome: false, isVersion139Plus: false };
  }
  const version = parseInt(chromeMatch[1], 10);
  return {
    isChrome: true,
    isVersion139Plus: version >= 139,
    version,
  };
}

// Track whether a real test inference probe has succeeded in this session
let hasVerifiedLocalInference = false;

export function markLocalInferenceVerified(): void {
  hasVerifiedLocalInference = true;
}

export function resetLocalInferenceVerification(): void {
  hasVerifiedLocalInference = false;
}

/**
 * Single status reader function for on-device AI model availability.
 * Calls LanguageModel.availability({ expectedOutputs: [{ type: 'text', languages: ['en'] }] }) only.
 * No expectedInputs, no create(), no empty-argument call.
 */
export async function getOnDeviceStatus(): Promise<DeviceAvailabilityInfo> {
  if (typeof window === 'undefined') {
    return {
      status: 'unavailable',
      statusLabel: 'UNAVAILABLE',
      engineName: 'Chrome Built-in AI',
      details: 'Window environment is not available.',
    };
  }

  const win = window as unknown as {
    LanguageModel?: {
      availability?: (options: {
        expectedOutputs: Array<{ type: string; languages: string[] }>;
      }) => Promise<string>;
    };
    ai?: {
      languageModel?: {
        availability?: (options: {
          expectedOutputs: Array<{ type: string; languages: string[] }>;
        }) => Promise<string>;
      };
    };
  };

  const lm = win.LanguageModel || win.ai?.languageModel;

  if (!lm || typeof lm.availability !== 'function') {
    return {
      status: 'unavailable',
      statusLabel: 'UNAVAILABLE',
      engineName: 'Chrome Built-in AI',
      details: 'window.LanguageModel is not available in this browser environment.',
    };
  }

  try {
    const rawResult = await lm.availability({
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });

    const normalized =
      typeof rawResult === 'string' ? rawResult.toLowerCase().trim() : String(rawResult);

    if (normalized === 'available' || normalized === 'readily') {
      return {
        status: 'ready',
        statusLabel: 'READY',
        rawStatus: typeof rawResult === 'string' ? rawResult : String(rawResult),
        engineName: 'Chrome Gemini Nano (On-Device)',
        details: 'Model is downloaded and ready for on-device inference.',
      };
    }

    if (normalized === 'downloadable' || normalized === 'after-download') {
      return {
        status: 'needs_download',
        statusLabel: 'NEEDS DOWNLOAD',
        rawStatus: typeof rawResult === 'string' ? rawResult : String(rawResult),
        engineName: 'Chrome Gemini Nano (On-Device)',
        details: 'Model assets are available for download.',
      };
    }

    if (normalized === 'downloading') {
      return {
        status: 'downloading',
        statusLabel: 'DOWNLOADING',
        rawStatus: typeof rawResult === 'string' ? rawResult : String(rawResult),
        engineName: 'Chrome Gemini Nano (On-Device)',
        details: 'Model download is currently in progress in Chrome components.',
      };
    }

    if (normalized === 'unavailable') {
      return {
        status: 'unavailable',
        statusLabel: 'UNAVAILABLE',
        rawStatus: typeof rawResult === 'string' ? rawResult : String(rawResult),
        engineName: 'Chrome Gemini Nano (On-Device)',
        details: 'LanguageModel reports unavailable for requested outputs.',
      };
    }

    return {
      status: 'unknown',
      statusLabel: 'UNKNOWN',
      rawStatus: String(rawResult),
      engineName: 'Chrome Gemini Nano (On-Device)',
      details: `LanguageModel returned raw value: "${rawResult}".`,
    };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : String(err);
    return {
      status: 'unavailable',
      statusLabel: 'UNAVAILABLE',
      rawStatus: reason,
      engineName: 'Chrome Gemini Nano (On-Device)',
      details: `LanguageModel.availability call failed: ${reason}`,
    };
  }
}

export const checkDeviceModelAvailability = getOnDeviceStatus;

// Explicit on-device model initialization with progress monitoring
export async function initializeOnDeviceModel(
  onProgress?: (progressValue: number) => void
): Promise<void> {
  // 1. Direct Chrome Prompt API / window.ai download monitor (Chrome 139+)
  if (typeof window !== 'undefined') {
    const win = window as unknown as {
      LanguageModel?: {
        create?: (options?: Record<string, unknown>) => Promise<{ destroy?: () => void }>;
      };
      ai?: {
        languageModel?: {
          create?: (options?: Record<string, unknown>) => Promise<{ destroy?: () => void }>;
        };
      };
    };
    const lm = win.LanguageModel || win.ai?.languageModel;

    if (lm?.create) {
      try {
        const session = await lm.create({
          monitor(m: EventTarget) {
            m.addEventListener('downloadprogress', (e: Event) => {
              const pe = e as ProgressEvent;
              if (pe.total && onProgress) {
                onProgress(Math.round((pe.loaded / pe.total) * 100));
              } else if (onProgress && typeof (e as unknown as { loaded?: number }).loaded === 'number') {
                const loaded = (e as unknown as { loaded: number }).loaded;
                const percent = loaded <= 1 ? Math.round(loaded * 100) : Math.round(loaded);
                onProgress(percent);
              }
            });
          },
        });
        session.destroy?.();
        return;
      } catch (chromeErr) {
        console.warn('Chrome Prompt API initialization note:', chromeErr);
      }
    }
  }

  // 2. Firebase AI Logic model initialization (official SDK path)
  if (aiService) {
    try {
      const model = getGenerativeModel(aiService, {
        mode: InferenceMode.ONLY_ON_DEVICE,
        onDeviceParams: {
          createOptions: {
            expectedInputs: [{ type: 'text', languages: ['en'] }],
            expectedOutputs: [{ type: 'text', languages: ['en'] }],
          },
        },
      });
      if (typeof model.initializeDeviceModel === 'function') {
        await model.initializeDeviceModel((val: number) => {
          const percent = val <= 1 ? Math.round(val * 100) : Math.round(val);
          onProgress?.(percent);
        });
        return;
      }
    } catch (err) {
      console.warn('Firebase AI Logic device model initialization note:', err);
    }
  }
}

// Extract recent turns for explicit user review and approval
export function extractRecentTurns(
  messages: ChatMessage[],
  maxTurns = 4
): ContextTurn[] {
  if (!messages || messages.length === 0) return [];
  return messages.slice(-maxTurns).map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content.trim(),
  }));
}

// Assemble prompt from approved context turns and user input (single-turn client composition)
export function assembleContextPrompt(
  approvedTurns: ContextTurn[],
  currentPrompt: string
): string {
  if (!approvedTurns || approvedTurns.length === 0) {
    return currentPrompt.trim();
  }

  const formattedHistory = approvedTurns
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.trim()}`)
    .join('\n\n');

  return `Here is the recent conversation context for continuity:\n\n${formattedHistory}\n\nUser: ${currentPrompt.trim()}\n\nAssistant:`;
}

// Single-turn context formatter: formats recent conversation turns into the prompt
export function formatConversationContext(
  messages: ChatMessage[],
  currentPrompt: string,
  maxTurns = 4
): string {
  const turns = extractRecentTurns(messages, maxTurns);
  return assembleContextPrompt(turns, currentPrompt);
}

// Classify and diagnose any cloud error with actionable remediation steps
export function parseCloudError(err: unknown): CloudErrorInfo {
  const rawError = err instanceof Error ? err.message : String(err);
  const lower = rawError.toLowerCase();

  if (
    lower.includes('requires firebase api configuration') ||
    lower.includes('mock_dev_key') ||
    lower.includes('mock_dev_api_key') ||
    lower.includes('credentials missing') ||
    lower.includes('configure your firebase project credentials') ||
    lower.includes('project credentials in .env.local')
  ) {
    return {
      title: 'Firebase Project Credentials Missing',
      rawError,
      fixGuide:
        'Cloud chat requires active Firebase project configuration. In .env.local, set your real Firebase credentials: VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_APP_ID. Restart the dev server after updating .env.local.',
      errorCategory: 'no_config',
    };
  }

  if (
    lower.includes('appcheck') ||
    lower.includes('app-check') ||
    lower.includes('recaptcha') ||
    lower.includes('app check')
  ) {
    return {
      title: 'Firebase App Check Verification Failed',
      rawError,
      fixGuide:
        'Firebase App Check rejected the request. Ensure you have registered your debug token in the Firebase Console (Firebase Console -> App Check -> Apps -> Manage debug tokens), or configured VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN in .env.local.',
      errorCategory: 'app_check',
    };
  }

  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('offline') ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return {
      title: 'Network / Offline Connection Failure',
      rawError,
      fixGuide:
        'Unable to reach cloud servers. Check your internet connection. In offline environments, switch to Private Local mode for zero-network on-device computation.',
      errorCategory: 'network',
    };
  }

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('401') ||
    lower.includes('403')
  ) {
    return {
      title: 'Firebase Authentication or API Permission Denied',
      rawError,
      fixGuide:
        'Google Cloud rejected the API request. Verify that your VITE_FIREBASE_API_KEY is active and that the Gemini API / Firebase AI Logic is enabled for your Google Cloud project in the Google Cloud Console.',
      errorCategory: 'auth_permission',
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('429')
  ) {
    return {
      title: 'API Quota Exceeded',
      rawError,
      fixGuide:
        'The cloud AI request hit Google Cloud / Gemini rate limits or quota. Wait a few moments or upgrade your project quota in Google Cloud Console.',
      errorCategory: 'quota',
    };
  }

  if (!isFirebaseConfigured()) {
    return {
      title: 'Firebase Project Credentials Missing',
      rawError,
      fixGuide:
        'Cloud chat requires active Firebase project configuration. In .env.local, set your real Firebase credentials: VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_STORAGE_BUCKET, VITE_FIREBASE_MESSAGING_SENDER_ID, and VITE_FIREBASE_APP_ID. Restart the dev server after updating .env.local.',
      errorCategory: 'no_config',
    };
  }

  return {
    title: 'Cloud Inference Error',
    rawError,
    fixGuide:
      'The cloud model request could not be completed. Check browser console logs and verify Firebase AI Logic service status in Firebase Console.',
    errorCategory: 'unknown',
  };
}

/**
 * Validates on-device AI response to prevent false successes, stubs, and echoed inputs.
 * Ensures genuine model inference occurred and strictly rejects echoed prompts or mock outputs.
 */
export function validateOnDeviceResponse(text: string, formattedPrompt: string): string {
  const trimmed = text?.trim() ?? '';
  if (!trimmed) {
    throw new Error('On-device AI engine generated an empty response.');
  }

  const lower = trimmed.toLowerCase();
  const lowerPrompt = formattedPrompt.trim().toLowerCase();

  // 1. Detect known Chromium Prompt API stub / echo warning indicators
  if (
    lower.includes('echoing back the input') ||
    lower.includes('model is not available in chromium') ||
    lower.startsWith('echo:')
  ) {
    throw new Error(
      `On-device model is not available in Chromium, or genuine local inference could not be completed. The API returned the input unchanged: "${trimmed}".`
    );
  }

  // 2. Detect exact echoed prompt (case-insensitive trim)
  if (lower === lowerPrompt) {
    throw new Error(
      `On-device model is not available in Chromium, or genuine local inference could not be completed. The API returned the input unchanged: "${trimmed}".`
    );
  }

  // 3. Detect if response is just the quoted prompt
  if (lower === `"${lowerPrompt}"` || lower === `'${lowerPrompt}'`) {
    throw new Error(
      `On-device model is not available in Chromium, or genuine local inference could not be completed. The API returned the input unchanged: "${trimmed}".`
    );
  }

  // 4. Detect echoed conversational wrapper template
  if (
    lower.startsWith('here is the recent conversation context') ||
    (lower.startsWith('user:') && lower.includes('assistant:'))
  ) {
    throw new Error(
      `On-device model is not available in Chromium, or genuine local inference could not be completed. The API returned the input unchanged: "${trimmed}".`
    );
  }

  return trimmed;
}

// On-device direct inference executor (ONLY_ON_DEVICE - strictly zero cloud transmission)
export async function executeOnDeviceInference(
  formattedPrompt: string,
  onProgress?: (progressValue: number) => void
): Promise<AIResponseResult> {
  const availability = await checkDeviceModelAvailability();
  if (availability.status === 'unavailable') {
    throw new Error(
      'On-device AI engine is currently unavailable on this device. Private Local mode will never route data to the cloud.'
    );
  }

  // Official Firebase AI Logic on-device execution (ONLY_ON_DEVICE - strictly zero cloud transmission)
  if (!aiService) {
    throw new Error('Firebase AI Logic SDK is not initialized.');
  }

  const model = getGenerativeModel(aiService, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      },
    },
  });



  // Call initializeDeviceModel after user interaction before generateContent
  if (typeof model.initializeDeviceModel === 'function') {
    await model.initializeDeviceModel((val: number) => {
      const percent = val <= 1 ? Math.round(val * 100) : Math.round(val);
      onProgress?.(percent);
    });
  }

  const result = await model.generateContent(formattedPrompt);
  const text = result.response.text();
  const validatedText = validateOnDeviceResponse(text, formattedPrompt);

  // Read exact inference source from response metadata
  const rawSource = result.response.inferenceSource;
  const inferenceSource: InferenceSourceType =
    rawSource === InferenceSource.IN_CLOUD ? 'in_cloud' : 'on_device';

  if (inferenceSource !== 'on_device') {
    throw new Error('Firebase AI Logic SDK did not confirm on-device inference source.');
  }

  markLocalInferenceVerified();

  return {
    text: validatedText,
    inferenceSource: 'on_device',
    modeUsed: 'private_local',
  };
}

// Smart Hybrid inference executor (PREFER_ON_DEVICE - cloud fallback only with explicit user permission)
export async function executeHybridInference(
  formattedPrompt: string,
  allowCloudFallback: boolean,
  onProgress?: (progressValue: number) => void
): Promise<AIResponseResult> {
  // If cloud fallback is not allowed, must attempt local on-device inference first
  if (!allowCloudFallback) {
    const availability = await checkDeviceModelAvailability();
    if (availability.status === 'unavailable') {
      throw new Error(
        'On-device AI engine is currently unavailable on this device. Cloud fallback requires explicit user approval.'
      );
    }
    const localResult = await aiExecutionEngine.executeOnDeviceInference(
      formattedPrompt,
      onProgress
    );
    return {
      ...localResult,
      modeUsed: 'hybrid_auto',
    };
  }

  // User explicitly granted cloud fallback permission:
  // Check if local on-device model is ready first
  const availability = await checkDeviceModelAvailability();
  if (availability.status === 'ready') {
    try {
      const localResult = await aiExecutionEngine.executeOnDeviceInference(
        formattedPrompt,
        onProgress
      );
      return {
        ...localResult,
        modeUsed: 'hybrid_auto',
      };
    } catch (hybridErr) {
      console.warn('Local inference attempt note, falling back to cloud:', hybridErr);
    }
  }

  // Cloud fallback granted explicitly by user
  const cloudRes = await aiExecutionEngine.executeCloudInference(formattedPrompt);
  return {
    ...cloudRes,
    modeUsed: 'hybrid_auto',
  };
}

// Cloud inference executor (ONLY_IN_CLOUD - used ONLY after explicit user approval)
export async function executeCloudInference(
  formattedPrompt: string
): Promise<AIResponseResult> {
  if (!isFirebaseConfigured() || !aiService) {
    throw new Error(
      'Cloud inference requires Firebase API configuration in .env.local. Please configure your Firebase project credentials.'
    );
  }

  // Ensure anonymous auth session is active before any cloud AI call
  const user = await ensureAnonymousAuth();
  if (!user) {
    throw new Error(
      'Unauthenticated: anonymous sign-in failed. Cloud request was not sent.'
    );
  }

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
  ];

  let lastError: unknown;
  for (const modelName of candidateModels) {
    try {
      const model = getGenerativeModel(aiService, {
        mode: InferenceMode.ONLY_IN_CLOUD,
        inCloudParams: { model: modelName },
      });

      const result = await model.generateContent(formattedPrompt);
      const text = result.response.text();

      const rawSource = result.response.inferenceSource;
      const inferenceSource: InferenceSourceType =
        rawSource === InferenceSource.ON_DEVICE ? 'on_device' : 'in_cloud';

      return {
        text,
        inferenceSource,
        modeUsed: 'cloud',
      };
    } catch (err: unknown) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('404') ||
        errMsg.includes('retired') ||
        errMsg.includes('no longer available') ||
        errMsg.includes('503') ||
        errMsg.includes('overloaded')
      ) {
        console.warn(`Model ${modelName} returned temporary error; trying next candidate:`, errMsg);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('All candidate cloud models failed to respond.');
}

export const aiExecutionEngine = {
  executeCloudInference,
  executeOnDeviceInference,
  validateOnDeviceResponse,
};
