/**
 * Tab-scoped workspace persistence.
 *
 * Workspaces are kept in sessionStorage so tool inputs survive in-tab navigation
 * and reloads, but are discarded by the browser when the tab closes. Nothing is
 * written to localStorage or IndexedDB; legacy entries from older versions are
 * purged on mount.
 *
 * A module-level memory cache sits in front of sessionStorage so state also
 * survives component remounts when sessionStorage is unavailable or over quota.
 */

export interface StoredWorkspace<T> {
  id: string;
  name: string;
  state: T;
}

const SESSION_WORKSPACE_PREFIX = 'devtools-session-workspaces-';
const SESSION_ACTIVE_PREFIX = 'devtools-session-active-workspace-';

/** Keys written by older versions that persisted workspaces in localStorage. */
export const LEGACY_LOCAL_WORKSPACE_PREFIX = 'devtools-workspaces-';
export const LEGACY_LOCAL_ACTIVE_PREFIX = 'devtools-active-workspace-';

const workspaceMemoryCache = new Map<string, StoredWorkspace<unknown>[]>();
const activeMemoryCache = new Map<string, string>();

function getSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage;
    if (typeof sessionStorage !== 'undefined') return sessionStorage;
  } catch {
    // Storage can throw when cookies/third-party storage are blocked
  }
  return null;
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // Storage can throw when cookies/third-party storage are blocked
  }
  return null;
}

function workspaceKey(storageKey: string): string {
  return `${SESSION_WORKSPACE_PREFIX}${storageKey}`;
}

function activeKey(storageKey: string): string {
  return `${SESSION_ACTIVE_PREFIX}${storageKey}`;
}

export function readSessionWorkspaces<T>(storageKey: string): StoredWorkspace<T>[] | null {
  const cached = workspaceMemoryCache.get(storageKey);
  if (cached && cached.length > 0) return cached as StoredWorkspace<T>[];

  const store = getSessionStorage();
  if (!store) return null;

  try {
    const raw = store.getItem(workspaceKey(storageKey));
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    workspaceMemoryCache.set(storageKey, parsed as StoredWorkspace<unknown>[]);
    return parsed as StoredWorkspace<T>[];
  } catch {
    return null;
  }
}

export function writeSessionWorkspaces<T>(storageKey: string, workspaces: StoredWorkspace<T>[]): void {
  workspaceMemoryCache.set(storageKey, workspaces as StoredWorkspace<unknown>[]);

  const store = getSessionStorage();
  if (!store) return;

  try {
    store.setItem(workspaceKey(storageKey), JSON.stringify(workspaces));
  } catch {
    // Keep the in-memory copy; it still survives in-tab navigation.
  }
}

export function readSessionActiveWorkspace(storageKey: string): string | null {
  const cached = activeMemoryCache.get(storageKey);
  if (cached) return cached;

  const store = getSessionStorage();
  if (!store) return null;

  try {
    const value = store.getItem(activeKey(storageKey));
    if (!value) return null;

    activeMemoryCache.set(storageKey, value);
    return value;
  } catch {
    return null;
  }
}

export function writeSessionActiveWorkspace(storageKey: string, id: string): void {
  activeMemoryCache.set(storageKey, id);

  const store = getSessionStorage();
  if (!store) return;

  try {
    store.setItem(activeKey(storageKey), id);
  } catch {
    // The active id is tiny and the memory cache still has it.
  }
}

/** Clears every workspace key from sessionStorage and the in-memory cache. */
export function clearWorkspaceSessionStorage(): void {
  workspaceMemoryCache.clear();
  activeMemoryCache.clear();

  const store = getSessionStorage();
  if (!store) return;

  try {
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && (key.startsWith(SESSION_WORKSPACE_PREFIX) || key.startsWith(SESSION_ACTIVE_PREFIX))) {
        keys.push(key);
      }
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

/**
 * Removes workspaces persisted by older versions in localStorage. Secrets must
 * never live there; this is safe to call on every tool mount. Omit `storageKey`
 * to purge every legacy workspace entry in the tab.
 */
export function purgeLegacyWorkspaceLocalStorage(storageKey?: string): void {
  const store = getLocalStorage();
  if (!store) return;

  try {
    if (storageKey) {
      store.removeItem(`${LEGACY_LOCAL_WORKSPACE_PREFIX}${storageKey}`);
      store.removeItem(`${LEGACY_LOCAL_ACTIVE_PREFIX}${storageKey}`);
      return;
    }

    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key && (key.startsWith(LEGACY_LOCAL_WORKSPACE_PREFIX) || key.startsWith(LEGACY_LOCAL_ACTIVE_PREFIX))) {
        keys.push(key);
      }
    }
    for (const key of keys) store.removeItem(key);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}

/** Removes the IndexedDB fallback entry written by older versions. */
export async function purgeLegacyWorkspaceIndexedDb(storageKey: string): Promise<void> {
  try {
    const { idbDelete } = await import('@/lib/storage/idbStorage');
    await idbDelete(`${LEGACY_LOCAL_WORKSPACE_PREFIX}${storageKey}`);
  } catch {
    // IndexedDB may be unavailable (private mode, SSR, tests)
  }
}
