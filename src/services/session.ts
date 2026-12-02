import { signOut } from 'firebase/auth';
import { collection, deleteDoc, getDocs, query, where } from 'firebase/firestore';
import { dbLocal } from '../db';
import { auth, db, isFirebaseConfigured } from '../firebase/config';

export const APP_WIPED_LOCAL_STORAGE_KEYS = ['aivarion-theme'] as const;

export const OFFLINE_WIPE_WARNING =
  'Some saved tasks are still on the server and cannot be deleted while offline. Wipe anyway?';

export interface WipeLocalSessionOptions {
  reload?: () => void;
}

export interface RemoteTaskDeleteFailure {
  id: string;
  title: string;
  error: string;
}

export interface RemoteCleanupProgress {
  phase: 'querying' | 'deleting' | 'wiping_local' | 'done';
  total: number;
  deleted: number;
  currentTaskTitle?: string;
}

export interface RemoteTaskCleanupResult {
  offline: boolean;
  total: number;
  deleted: number;
  failures: RemoteTaskDeleteFailure[];
}

export interface LockAndWipeOptions extends WipeLocalSessionOptions {
  allowOfflineWipe?: boolean;
  confirmOfflineWipe?: () => boolean | Promise<boolean>;
  skipRemoteCleanup?: boolean;
  onProgress?: (progress: RemoteCleanupProgress) => void;
}

export interface LockAndWipeResult {
  status: 'wiped' | 'needs_offline_confirmation' | 'cancelled' | 'partial_failure';
  total: number;
  deleted: number;
  failures: RemoteTaskDeleteFailure[];
}

function deleteIndexedDatabase(name: string): Promise<void> {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.deleteDatabase !== 'function') {
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    const timer = setTimeout(finish, 1500);

    try {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => {
        clearTimeout(timer);
        finish();
      };
      req.onerror = () => {
        clearTimeout(timer);
        finish();
      };
      req.onblocked = () => {
        clearTimeout(timer);
        finish();
      };
    } catch {
      clearTimeout(timer);
      finish();
    }
  });
}

function defaultReloadToLanding(): void {
  if (typeof window !== 'undefined' && window.location) {
    window.location.assign('/');
  }
}

/**
 * Wipes local AIVARION session data in strict order:
 * 1. Delete Dexie database aivarion_private_db
 * 2. Remove app-owned localStorage keys (aivarion-theme)
 * 3. Delete AIVARION / Workbox Cache Storage entries
 * 4. Sign out Firebase Auth
 * 5. Delete firebaseLocalStorageDb IndexedDB database
 * 6. Reload to the landing page
 */
export async function wipeLocalSession(options?: WipeLocalSessionOptions): Promise<void> {
  // 1. Delete Dexie database aivarion_private_db
  try {
    await dbLocal.delete();
  } catch (err) {
    console.warn('Failed to delete aivarion_private_db via Dexie:', err);
    await deleteIndexedDatabase('aivarion_private_db');
  }

  // 2. Remove app-owned localStorage keys (preserving non-personal preferences like session mode)
  if (typeof localStorage !== 'undefined') {
    for (const key of APP_WIPED_LOCAL_STORAGE_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  // 3. Delete AIVARION / Workbox Cache Storage entries, if any exist
  if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
    try {
      const cacheNames = await caches.keys();
      const targetCaches = cacheNames.filter((name) => {
        const lower = name.toLowerCase();
        return lower.includes('aivarion') || lower.includes('workbox');
      });
      await Promise.all(targetCaches.map((name) => caches.delete(name)));
    } catch (err) {
      console.warn('Failed to clear Cache Storage entries:', err);
    }
  }

  // 4. Sign out Firebase Auth
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Firebase Auth signOut note during local wipe:', err);
  }

  // 5. Delete firebaseLocalStorageDb IndexedDB database
  await deleteIndexedDatabase('firebaseLocalStorageDb');

  // 6. Reload page to the landing page
  const reload = options?.reload ?? defaultReloadToLanding;
  reload();
}

/**
 * Deletes remote Firestore tasks owned by the currently signed-in user when online.
 * Does not query or delete anything while offline or signed out.
 */
export async function deleteRemoteUserTasks(
  onProgress?: (progress: RemoteCleanupProgress) => void
): Promise<RemoteTaskCleanupResult> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!isOnline) {
    return { offline: true, total: 0, deleted: 0, failures: [] };
  }

  if (!isFirebaseConfigured() || !auth.currentUser) {
    return { offline: false, total: 0, deleted: 0, failures: [] };
  }

  const uid = auth.currentUser.uid;
  onProgress?.({ phase: 'querying', total: 0, deleted: 0 });

  let docs: Array<{ id: string; ref: Parameters<typeof deleteDoc>[0]; data: () => Record<string, unknown> }>;
  try {
    const tasksQuery = query(collection(db, 'tasks'), where('userId', '==', uid));
    const snapshot = await getDocs(tasksQuery);
    docs = snapshot.docs as typeof docs;
  } catch (err) {
    return {
      offline: false,
      total: 0,
      deleted: 0,
      failures: [
        {
          id: 'tasks_query',
          title: 'Saved server tasks',
          error: err instanceof Error ? err.message : String(err),
        },
      ],
    };
  }

  const total = docs.length;
  let deleted = 0;
  const failures: RemoteTaskDeleteFailure[] = [];

  for (const docSnap of docs) {
    const data = docSnap.data?.() ?? {};
    const title =
      typeof data.title === 'string' && data.title.trim().length > 0
        ? data.title.trim()
        : docSnap.id;

    onProgress?.({
      phase: 'deleting',
      total,
      deleted,
      currentTaskTitle: title,
    });

    try {
      await deleteDoc(docSnap.ref);
      deleted += 1;
    } catch (err) {
      failures.push({
        id: docSnap.id,
        title,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    onProgress?.({
      phase: 'deleting',
      total,
      deleted,
      currentTaskTitle: title,
    });
  }

  return { offline: false, total, deleted, failures };
}

/**
 * Full Lock and Wipe orchestration:
 * - If offline: requires explicit confirmation before wiping locally and never touches remote tasks.
 * - If online and signed in: deletes owned Firestore tasks first, reporting progress and failures.
 * - Then executes wipeLocalSession().
 */
export async function lockAndWipeSession(
  options?: LockAndWipeOptions
): Promise<LockAndWipeResult> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline) {
    if (!options?.allowOfflineWipe) {
      if (options?.confirmOfflineWipe) {
        const confirmed = await options.confirmOfflineWipe();
        if (!confirmed) {
          return { status: 'cancelled', total: 0, deleted: 0, failures: [] };
        }
      } else {
        return {
          status: 'needs_offline_confirmation',
          total: 0,
          deleted: 0,
          failures: [],
        };
      }
    }

    options?.onProgress?.({ phase: 'wiping_local', total: 0, deleted: 0 });
    await wipeLocalSession({ reload: options?.reload });
    options?.onProgress?.({ phase: 'done', total: 0, deleted: 0 });
    return { status: 'wiped', total: 0, deleted: 0, failures: [] };
  }

  let total = 0;
  let deleted = 0;

  if (!options?.skipRemoteCleanup) {
    const remoteResult = await deleteRemoteUserTasks(options?.onProgress);
    total = remoteResult.total;
    deleted = remoteResult.deleted;

    if (remoteResult.failures.length > 0) {
      return {
        status: 'partial_failure',
        total,
        deleted,
        failures: remoteResult.failures,
      };
    }
  }

  options?.onProgress?.({ phase: 'wiping_local', total, deleted });
  await wipeLocalSession({ reload: options?.reload });
  options?.onProgress?.({ phase: 'done', total, deleted });

  return { status: 'wiped', total, deleted, failures: [] };
}
