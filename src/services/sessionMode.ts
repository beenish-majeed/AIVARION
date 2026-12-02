export type SessionMode = 'keep' | 'fresh';

export const SESSION_MODE_KEY = 'aivarion-session-mode';
export const SESSION_MARKER_KEY = 'aivarion-session-active';

export function getSessionMode(): SessionMode {
  if (typeof localStorage === 'undefined') {
    return 'keep';
  }
  try {
    const saved = localStorage.getItem(SESSION_MODE_KEY);
    return saved === 'fresh' ? 'fresh' : 'keep';
  } catch {
    return 'keep';
  }
}

export function markSessionActive(): void {
  if (typeof sessionStorage === 'undefined') {
    return;
  }
  try {
    sessionStorage.setItem(SESSION_MARKER_KEY, '1');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function hasSessionMarker(): boolean {
  if (typeof sessionStorage === 'undefined') {
    return false;
  }
  try {
    return sessionStorage.getItem(SESSION_MARKER_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSessionMode(mode: SessionMode): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SESSION_MODE_KEY, mode);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
  if (mode === 'fresh') {
    markSessionActive();
  }
}

export function shouldWipeOnStartup(): boolean {
  return getSessionMode() === 'fresh' && !hasSessionMarker();
}
