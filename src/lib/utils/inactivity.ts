/** Auto-clear in-memory sensitive state after 1 hour of user inactivity. */
export const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000;

/** Custom window event dispatched when the inactivity timeout fires. */
export const INACTIVITY_CLEAR_EVENT = 'devtools:inactivity-clear';

const HANDOFF_PREFIX = 'devtools-handoff-';

/** Removes any pending cross-tool handoff payloads from sessionStorage. */
export function clearHandoffSessionStorage(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith(HANDOFF_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

export interface InactivityMonitorHandle {
  recordActivity: () => void;
  stop: () => void;
}

/**
 * Starts a throttled inactivity timer that invokes `onTimeout` after `timeoutMs`
 * without any recorded activity. Returns `recordActivity` and `stop` controls.
 */
export function createInactivityMonitor(
  onTimeout: () => void,
  timeoutMs = INACTIVITY_TIMEOUT_MS
): InactivityMonitorHandle {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let lastResetAt = 0;

  const schedule = () => {
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      onTimeout();
    }, timeoutMs);
  };

  const recordActivity = () => {
    const now = Date.now();
    // Throttle timer resets to at most once every 15s on rapid mouse/scroll events
    if (timerId !== null && now - lastResetAt < 15_000) return;
    lastResetAt = now;
    schedule();
  };

  const stop = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  lastResetAt = Date.now();
  schedule();

  return { recordActivity, stop };
}
