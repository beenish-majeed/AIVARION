import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  executeOnDeviceInference,
  executeCloudInference,
  executeHybridInference,
  initializeOnDeviceModel,
  validateOnDeviceResponse,
  isChromeDesktop139OrNewer,
  checkDeviceModelAvailability,
  getOnDeviceStatus,
  formatConversationContext,
  parseCloudError,
} from '../services/aiService';
import * as aiServiceModule from '../services/aiService';

function mockChromeLanguageModel(options?: {
  availability?: string;
  promptMock?: ReturnType<typeof vi.fn>;
  destroyMock?: ReturnType<typeof vi.fn>;
  createImplementation?: (options?: Record<string, unknown>) => Promise<unknown>;
}) {
  const availability = options?.availability ?? 'available';
  const promptMock = options?.promptMock ?? vi.fn().mockResolvedValue('Default response');
  const destroyMock = options?.destroyMock ?? vi.fn();

  const lm = {
    availability: vi.fn().mockResolvedValue(availability),
    create:
      options?.createImplementation ??
      vi.fn().mockResolvedValue({
        prompt: promptMock,
        destroy: destroyMock,
      }),
  };

  (window as unknown as { LanguageModel: unknown }).LanguageModel = lm;
  (window as unknown as { ai: { languageModel: unknown } }).ai = { languageModel: lm };
  return { lm, promptMock, destroyMock };
}

function cleanupChromeLanguageModel() {
  delete (window as unknown as { LanguageModel?: unknown }).LanguageModel;
  delete (window as unknown as { ai?: unknown }).ai;
}

describe('Firebase AI Logic Hybrid Inference & Chrome Desktop 139+ Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanupChromeLanguageModel();
  });

  describe('1. Chrome Desktop 139+ Detection & Compatibility', () => {
    it('accurately identifies Chrome Desktop version 139 or newer', () => {
      // Mock navigator.userAgent for Chrome 139
      const originalUa = navigator.userAgent;
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36',
        configurable: true,
      });

      const res139 = isChromeDesktop139OrNewer();
      expect(res139.isChrome).toBe(true);
      expect(res139.isVersion139Plus).toBe(true);
      expect(res139.version).toBe(139);

      // Mock older Chrome 120
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        configurable: true,
      });

      const res120 = isChromeDesktop139OrNewer();
      expect(res120.isChrome).toBe(true);
      expect(res120.isVersion139Plus).toBe(false);

      // Restore
      Object.defineProperty(navigator, 'userAgent', {
        value: originalUa,
        configurable: true,
      });
    });

    it('gracefully reports unavailable when window.LanguageModel is absent', async () => {
      cleanupChromeLanguageModel();
      const avail = await getOnDeviceStatus();
      expect(avail.status).toBe('unavailable');
      expect(avail.statusLabel).toBe('UNAVAILABLE');
      expect(avail.details).toBeDefined();
    });
  });

  describe('2. Single Status Reader: getOnDeviceStatus()', () => {
    it('maps "available" to READY', async () => {
      const { lm } = mockChromeLanguageModel({ availability: 'available' });
      const status = await getOnDeviceStatus();

      expect(status.status).toBe('ready');
      expect(status.statusLabel).toBe('READY');
      expect(lm.availability).toHaveBeenCalledWith({
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
      expect(lm.create).not.toHaveBeenCalled();
    });

    it('maps "downloadable" to NEEDS DOWNLOAD', async () => {
      const { lm } = mockChromeLanguageModel({ availability: 'downloadable' });
      const status = await getOnDeviceStatus();

      expect(status.status).toBe('needs_download');
      expect(status.statusLabel).toBe('NEEDS DOWNLOAD');
      expect(lm.availability).toHaveBeenCalledWith({
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
      expect(lm.create).not.toHaveBeenCalled();
    });

    it('maps "downloading" to DOWNLOADING', async () => {
      const { lm } = mockChromeLanguageModel({ availability: 'downloading' });
      const status = await getOnDeviceStatus();

      expect(status.status).toBe('downloading');
      expect(status.statusLabel).toBe('DOWNLOADING');
      expect(lm.create).not.toHaveBeenCalled();
    });

    it('maps "unavailable" to UNAVAILABLE with reason', async () => {
      const { lm } = mockChromeLanguageModel({ availability: 'unavailable' });
      const status = await getOnDeviceStatus();

      expect(status.status).toBe('unavailable');
      expect(status.statusLabel).toBe('UNAVAILABLE');
      expect(status.details).toContain('unavailable');
      expect(lm.create).not.toHaveBeenCalled();
    });

    it('maps unknown value to UNKNOWN with raw value preserved', async () => {
      const { lm } = mockChromeLanguageModel({ availability: 'pending_installation' });
      const status = await getOnDeviceStatus();

      expect(status.status).toBe('unknown');
      expect(status.statusLabel).toBe('UNKNOWN');
      expect(status.rawStatus).toBe('pending_installation');
      expect(status.details).toContain('pending_installation');
      expect(lm.create).not.toHaveBeenCalled();
    });

    it('handles LanguageModel.availability throwing an error', async () => {
      (window as unknown as { LanguageModel: unknown }).LanguageModel = {
        availability: vi.fn().mockRejectedValue(new Error('Hardware unsupported')),
      };

      const status = await getOnDeviceStatus();
      expect(status.status).toBe('unavailable');
      expect(status.statusLabel).toBe('UNAVAILABLE');
      expect(status.details).toContain('Hardware unsupported');
    });
  });

  describe('3. Single-Turn Text Generation Context Composition', () => {
    it('composes multi-turn history into single-turn text prompt without unsupported local multi-turn sessions', () => {
      const messages = [
        {
          id: '1',
          conversationId: 'c1',
          role: 'user' as const,
          content: 'What is WebAssembly?',
          createdAt: 1000,
          modeUsed: 'private_local' as const,
        },
        {
          id: '2',
          conversationId: 'c1',
          role: 'assistant' as const,
          content: 'WebAssembly is a binary instruction format for a stack-based virtual machine.',
          createdAt: 2000,
          inferenceSource: 'on_device' as const,
          modeUsed: 'private_local' as const,
        },
      ];

      const singleTurnPrompt = formatConversationContext(messages, 'What languages compile to it?');
      expect(singleTurnPrompt).toContain('What is WebAssembly?');
      expect(singleTurnPrompt).toContain('What languages compile to it?');
      expect(singleTurnPrompt).toContain('Assistant:');
    });
  });

  describe('4. Private Local Mode (InferenceMode.ONLY_ON_DEVICE)', () => {
    it('runs on-device with zero network and returns inferenceSource on_device', async () => {
      const promptMock = vi.fn().mockResolvedValue('Local private answer: Python decorators wrap functions.');
      const destroyMock = vi.fn();

      mockChromeLanguageModel({
        availability: 'available',
        promptMock,
        destroyMock,
      });

      const result = await executeOnDeviceInference('Explain decorators');
      expect(result.text).toBe('Local private answer: Python decorators wrap functions.');
      expect(result.inferenceSource).toBe('on_device');
      expect(result.modeUsed).toBe('private_local');
      expect(promptMock).toHaveBeenCalled();
      const callArg = promptMock.mock.calls[0][0];
      if (typeof callArg === 'string') {
        expect(callArg).toBe('Explain decorators');
      } else {
        expect(JSON.stringify(callArg)).toContain('Explain decorators');
      }
    });

    it('works offline with internet disconnected after model download', async () => {
      const promptMock = vi.fn().mockResolvedValue('Offline local calculation result: 42');
      mockChromeLanguageModel({
        availability: 'available',
        promptMock,
      });

      // Disconnect internet
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });

      const result = await executeOnDeviceInference('Compute 6 * 7 offline');
      expect(result.text).toBe('Offline local calculation result: 42');
      expect(result.inferenceSource).toBe('on_device');

      // Restore
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    });

    it('never falls back to cloud when local inference fails in Private Local mode', async () => {
      cleanupChromeLanguageModel();
      // With no window.LanguageModel, Private Local must throw rather than silently routing to cloud
      await expect(executeOnDeviceInference('Private secret query')).rejects.toThrow(
        /No cloud fallback is permitted in Private Local mode|Private Local mode will never route data to the cloud/i
      );
    });

    it('rejects echoed input and stub warnings as false successes', async () => {
      // Validate direct function behavior
      expect(() => validateOnDeviceResponse('hi', 'hi')).toThrow(
        /returned the input unchanged/i
      );
      expect(() =>
        validateOnDeviceResponse(
          'On-device model is not available in Chromium, this API is just echoing back the input: hi',
          'hi'
        )
      ).toThrow(/returned the input unchanged/i);
      expect(() => validateOnDeviceResponse('   ', 'Explain gravity')).toThrow(
        /empty response/i
      );

      // Validate rejection through executeOnDeviceInference pipeline
      mockChromeLanguageModel({
        availability: 'available',
        promptMock: vi.fn().mockResolvedValue('hi'),
      });

      await expect(executeOnDeviceInference('hi')).rejects.toThrow(
        /returned the input unchanged/i
      );
    });
  });

  describe('5. Smart Hybrid Mode (InferenceMode.PREFER_ON_DEVICE)', () => {
    it('tries on-device first when local model is ready', async () => {
      const promptMock = vi.fn().mockResolvedValue('Fast local response in hybrid mode.');
      mockChromeLanguageModel({
        availability: 'available',
        promptMock,
      });

      // When allowCloudFallback is false (without user permission)
      const resWithoutPerm = await executeHybridInference('Hybrid test query', false);
      expect(resWithoutPerm.inferenceSource).toBe('on_device');
      expect(resWithoutPerm.modeUsed).toBe('hybrid_auto');
      expect(resWithoutPerm.text).toBe('Fast local response in hybrid mode.');
    });

    it('refuses cloud fallback without explicit user permission', async () => {
      cleanupChromeLanguageModel();
      // Without local model and allowCloudFallback = false
      await expect(executeHybridInference('Sensitive local query', false)).rejects.toThrow(
        /Cloud fallback requires explicit user approval/i
      );
    });

    it('falls back to cloud only when user explicitly grants permission', async () => {
      cleanupChromeLanguageModel();
      // Mock executeCloudInference
      const cloudSpy = vi
        .spyOn(aiServiceModule.aiExecutionEngine, 'executeCloudInference')
        .mockResolvedValueOnce({
          text: 'Verified cloud response via Gemini 2.5 Flash.',
          inferenceSource: 'in_cloud',
          modeUsed: 'cloud',
        });

      // With permission granted (allowCloudFallback = true)
      const resWithPerm = await executeHybridInference('Cloud fallback query', true);
      expect(resWithPerm.inferenceSource).toBe('in_cloud');
      expect(resWithPerm.modeUsed).toBe('hybrid_auto');
      expect(resWithPerm.text).toBe('Verified cloud response via Gemini 2.5 Flash.');
      expect(cloudSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('6. On-Device Model Initialization & Download Progress', () => {
    it('invokes download progress monitor callback during initialization', async () => {
      const progressValues: number[] = [];

      mockChromeLanguageModel({
        availability: 'downloadable',
        createImplementation: async (options) => {
          if (options && typeof options.monitor === 'function') {
            const emitter = new EventTarget();
            (options.monitor as (target: EventTarget) => void)(emitter);
            const progressEvent = new Event('downloadprogress') as ProgressEvent;
            Object.defineProperty(progressEvent, 'loaded', { value: 50 });
            Object.defineProperty(progressEvent, 'total', { value: 100 });
            emitter.dispatchEvent(progressEvent);
          }
          return {
            destroy: vi.fn(),
          };
        },
      });

      await initializeOnDeviceModel((progress) => {
        progressValues.push(progress);
      });

      expect(progressValues).toContain(50);
    });
  });

  describe('7. Firebase App Check & Diagnostic Enforcement', () => {
    it('diagnoses App Check verification failure with debug token guidance', () => {
      const appCheckErr = new Error('FirebaseError: AppCheck: Requests are blocked by App Check.');
      const parsed = parseCloudError(appCheckErr);

      expect(parsed.errorCategory).toBe('app_check');
      expect(parsed.title).toContain('App Check Verification Failed');
      expect(parsed.fixGuide).toContain('Manage debug tokens');
    });

    it('diagnoses offline network status without crashing', () => {
      const networkErr = new Error('TypeError: Failed to fetch');
      const parsed = parseCloudError(networkErr);

      expect(parsed.errorCategory).toBe('network');
      expect(parsed.title).toContain('Network / Offline Connection Failure');
      expect(parsed.fixGuide).toContain('Private Local mode');
    });
  });
});
