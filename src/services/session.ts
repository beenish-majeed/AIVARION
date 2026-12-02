import { signOut } from 'firebase/auth';
import { dbLocal } from '../db';
import { auth } from '../firebase/config';

export const APP_WIPED_LOCAL_STORAGE_KEYS = ['aivarion-theme'] as const;

export interface WipeLocalSessionOptions {
  reload?: () => void;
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
