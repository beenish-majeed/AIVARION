import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import * as firebaseAuth from 'firebase/auth';
import * as firebaseFirestore from 'firebase/firestore';
import { dbLocal } from '../db';
import * as firebaseConfig from '../firebase/config';
import * as sessionService from '../services/session';
import { SESSION_MARKER_KEY, SESSION_MODE_KEY } from '../services/sessionMode';
import { App } from '../App';
import { SettingsView } from '../components/app/SettingsView';

describe('Session Isolation and Wipe', () => {
  const originalCaches = globalThis.caches;
  const originalOnLineDescriptor = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');

  const setNavigatorOnline = (online: boolean) => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => online,
    });
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, '', '/');
    setNavigatorOnline(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalCaches === undefined) {
      // @ts-expect-error restore missing caches global
      delete globalThis.caches;
    } else {
      Object.defineProperty(globalThis, 'caches', {
        configurable: true,
        writable: true,
        value: originalCaches,
      });
    }
    if (originalOnLineDescriptor) {
      Object.defineProperty(Navigator.prototype, 'onLine', originalOnLineDescriptor);
    }
  });

  it('wipeLocalSession calls all six cleanup steps in exact required order and preserves session mode', async () => {
    const callOrder: string[] = [];

    localStorage.setItem('aivarion-theme', 'light');
    localStorage.setItem(SESSION_MODE_KEY, 'fresh');

    vi.spyOn(dbLocal, 'delete').mockImplementation((() => {
      callOrder.push('1:dexie.delete');
      return Promise.resolve();
    }) as unknown as typeof dbLocal.delete);

    const originalRemoveItem = localStorage.removeItem.bind(localStorage);
    vi.spyOn(localStorage, 'removeItem').mockImplementation((key: string) => {
      callOrder.push(`2:localStorage.removeItem:${key}`);
      return originalRemoveItem(key);
    });

    const mockCaches = {
      keys: vi.fn().mockImplementation(async () => [
        'workbox-precache-v2-http://localhost/',
        'aivarion-runtime',
        'unrelated-cache',
      ]),
      delete: vi.fn().mockImplementation(async (name: string) => {
        callOrder.push(`3:caches.delete:${name}`);
        return true;
      }),
    };
    Object.defineProperty(globalThis, 'caches', {
      configurable: true,
      writable: true,
      value: mockCaches,
    });

    vi.spyOn(firebaseAuth, 'signOut').mockImplementation(async () => {
      callOrder.push('4:auth.signOut');
    });

    vi.spyOn(indexedDB, 'deleteDatabase').mockImplementation((name: string) => {
      callOrder.push(`5:indexedDB.deleteDatabase:${name}`);
      const req = {
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onblocked: null as ((ev: Event) => void) | null,
      };
      queueMicrotask(() => req.onsuccess?.(new Event('success')));
      return req as unknown as IDBOpenDBRequest;
    });

    const reloadSpy = vi.fn(() => {
      callOrder.push('6:reload');
    });

    await sessionService.wipeLocalSession({ reload: reloadSpy });

    expect(callOrder).toEqual([
      '1:dexie.delete',
      '2:localStorage.removeItem:aivarion-theme',
      '3:caches.delete:workbox-precache-v2-http://localhost/',
      '3:caches.delete:aivarion-runtime',
      '4:auth.signOut',
      '5:indexedDB.deleteDatabase:firebaseLocalStorageDb',
      '6:reload',
    ]);

    expect(mockCaches.delete).not.toHaveBeenCalledWith('unrelated-cache');
    expect(localStorage.getItem('aivarion-theme')).toBeNull();
    expect(localStorage.getItem(SESSION_MODE_KEY)).toBe('fresh');
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('in fresh-start mode with no sessionStorage marker, wipe runs before data is shown', async () => {
    localStorage.setItem(SESSION_MODE_KEY, 'fresh');
    sessionStorage.removeItem(SESSION_MARKER_KEY);
    window.history.pushState({}, '', '/app');

    let resolveWipe!: () => void;
    const wipePromise = new Promise<void>((resolve) => {
      resolveWipe = resolve;
    });

    const wipeSpy = vi
      .spyOn(sessionService, 'wipeLocalSession')
      .mockImplementation(() => wipePromise);

    render(<App />);

    // Before wipe resolves, workspace data must NOT be rendered
    expect(screen.getByText(/Starting fresh session/i)).toBeInTheDocument();
    expect(screen.queryByText(/New Conversation/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Your thoughts are yours/i)).not.toBeInTheDocument();

    await waitFor(() => {
      expect(wipeSpy).toHaveBeenCalledTimes(1);
    });

    // Session marker must be set so the post-wipe reload does not loop
    expect(sessionStorage.getItem(SESSION_MARKER_KEY)).toBe('1');

    resolveWipe();

    // After wipe completes (in tests where reload is mocked), app unlocks cleanly
    expect(
      await screen.findByText(/New Conversation/i, {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('offline wipe path requires confirmation and does not delete remote tasks', async () => {
    setNavigatorOnline(false);

    const getDocsSpy = vi.spyOn(firebaseFirestore, 'getDocs');
    const deleteDocSpy = vi.spyOn(firebaseFirestore, 'deleteDoc');
    const deleteDbSpy = vi.spyOn(dbLocal, 'delete').mockResolvedValue(undefined);
    const signOutSpy = vi.spyOn(firebaseAuth, 'signOut').mockResolvedValue(undefined);
    const reloadSpy = vi.fn();

    // Without confirmation callback or allowOfflineWipe, returns needs_offline_confirmation
    const pendingResult = await sessionService.lockAndWipeSession({ reload: reloadSpy });
    expect(pendingResult.status).toBe('needs_offline_confirmation');
    expect(getDocsSpy).not.toHaveBeenCalled();
    expect(deleteDocSpy).not.toHaveBeenCalled();
    expect(deleteDbSpy).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();

    // Declining offline confirmation cancels without wiping or touching remote tasks
    const declinedConfirm = vi.fn().mockResolvedValue(false);
    const cancelledResult = await sessionService.lockAndWipeSession({
      confirmOfflineWipe: declinedConfirm,
      reload: reloadSpy,
    });
    expect(declinedConfirm).toHaveBeenCalledTimes(1);
    expect(cancelledResult.status).toBe('cancelled');
    expect(getDocsSpy).not.toHaveBeenCalled();
    expect(deleteDocSpy).not.toHaveBeenCalled();
    expect(deleteDbSpy).not.toHaveBeenCalled();
    expect(reloadSpy).not.toHaveBeenCalled();

    // UI flow in SettingsView while offline shows exact warning and only wipes on "Wipe anyway"
    render(<SettingsView currentMode="private_local" onChangeMode={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Lock and wipe/i }));
    expect(
      screen.getByText(
        'This deletes all notes, chats, and quiz history on this device and signs out.'
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirm lock and wipe/i }));

    expect(
      await screen.findByText(
        'Some saved tasks are still on the server and cannot be deleted while offline. Wipe anyway?'
      )
    ).toBeInTheDocument();
    expect(getDocsSpy).not.toHaveBeenCalled();
    expect(deleteDocSpy).not.toHaveBeenCalled();
    expect(deleteDbSpy).not.toHaveBeenCalled();

    // Confirming "Wipe anyway" wipes locally without touching remote tasks
    const lockWipeSpy = vi
      .spyOn(sessionService, 'lockAndWipeSession')
      .mockResolvedValue({ status: 'wiped', total: 0, deleted: 0, failures: [] });

    fireEvent.click(screen.getByRole('button', { name: /Wipe anyway/i }));
    await waitFor(() => {
      expect(lockWipeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ allowOfflineWipe: true })
      );
    });
    expect(getDocsSpy).not.toHaveBeenCalled();
    expect(deleteDocSpy).not.toHaveBeenCalled();
    expect(signOutSpy).not.toHaveBeenCalled();
  });

  it('online remote task cleanup queries user tasks, deletes them, and reports failed tasks', async () => {
    setNavigatorOnline(true);

    vi.spyOn(firebaseConfig, 'isFirebaseConfigured').mockReturnValue(true);
    const originalUser = firebaseConfig.auth.currentUser;
    Object.defineProperty(firebaseConfig.auth, 'currentUser', {
      configurable: true,
      get: () => ({ uid: 'user_abc_123', isAnonymous: true }),
    });

    const ref1 = { id: 'task_1' } as unknown as firebaseFirestore.DocumentReference;
    const ref2 = { id: 'task_2' } as unknown as firebaseFirestore.DocumentReference;

    const getDocsSpy = vi.spyOn(firebaseFirestore, 'getDocs').mockResolvedValue({
      docs: [
        { id: 'task_1', ref: ref1, data: () => ({ title: 'Read chapter 1' }) },
        { id: 'task_2', ref: ref2, data: () => ({ title: 'Practice loops' }) },
      ],
    } as unknown as firebaseFirestore.QuerySnapshot);

    const deleteDocSpy = vi
      .spyOn(firebaseFirestore, 'deleteDoc')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('permission-denied'));

    const progressEvents: sessionService.RemoteCleanupProgress[] = [];
    const reloadSpy = vi.fn();

    try {
      const result = await sessionService.lockAndWipeSession({
        onProgress: (p) => progressEvents.push(p),
        reload: reloadSpy,
      });

      expect(getDocsSpy).toHaveBeenCalledTimes(1);
      expect(deleteDocSpy).toHaveBeenCalledTimes(2);
      expect(result.status).toBe('partial_failure');
      expect(result.total).toBe(2);
      expect(result.deleted).toBe(1);
      expect(result.failures).toEqual([
        {
          id: 'task_2',
          title: 'Practice loops',
          error: 'permission-denied',
        },
      ]);
      expect(progressEvents.some((e) => e.phase === 'querying')).toBe(true);
      expect(progressEvents.some((e) => e.phase === 'deleting' && e.total === 2)).toBe(true);
      expect(reloadSpy).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(firebaseConfig.auth, 'currentUser', {
        configurable: true,
        value: originalUser,
      });
    }
  });
});
