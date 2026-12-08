import * as React from 'react';
import { useState, useCallback, useEffect } from 'react';
import { toast } from '@/components/ui/Toast';
import { readToolHandoff, clearToolHandoff, prefillFromSearch, scheduleStripPrefillParam } from '@/lib/utils/toolHandoff';
import { normalizeTabName, nextTabName } from '@/lib/utils/workspaceNames';
import { encodeShareState, decodeShareState } from '@/lib/utils/shareCodec';
import { INACTIVITY_CLEAR_EVENT } from '@/lib/utils/inactivity';
import {
  readSessionWorkspaces,
  writeSessionWorkspaces,
  readSessionActiveWorkspace,
  writeSessionActiveWorkspace,
  purgeLegacyWorkspaceLocalStorage,
  purgeLegacyWorkspaceIndexedDb,
} from '@/lib/storage/workspaceSession';

export interface Workspace<T> {
  id: string;
  name: string;
  state: T;
}

export interface UseWorkspacesOptions {
  /**
   * Where workspace state is kept:
   * - 'session' (default): sessionStorage, so inputs survive in-tab navigation
   *   and reloads but are discarded when the tab closes. A module-level memory
   *   cache also covers remounts when sessionStorage is unavailable or full.
   * - 'memory': React state only; state is lost when the tool page unmounts.
   */
  persistence?: 'session' | 'memory';
}

function deepClone<T>(v: T): T {
  try {
    if (typeof structuredClone === 'function') return structuredClone(v);
  } catch {}
  return JSON.parse(JSON.stringify(v));
}

const SHARE_HASH_PREFIX = '#share=';
/** Longest share URL we'll hand out; modern browsers cope well beyond this. */
const MAX_SHARE_URL_LENGTH = 16_000;
/**
 * Derived/generated fields every tool recomputes from its inputs on load. They are
 * dropped from share links (hydration merges over defaultState, so they come back as defaults).
 */
const DEFAULT_SHARE_OMIT_KEYS: readonly string[] = [
  'output', 'parsedData', 'error', 'validation',
  'splitRows', 'unifiedLines', 'diffLineIndices', 'splitRowIndices',
  'signatureStatus', 'signatureMessage',
  'verifySecret', 'signSecret',
];

/** Synchronously grab the raw `#share=` payload (decoding is async and happens later). */
function readSharedHashRaw(): string | null {
  try {
    const hash = window.location.hash;
    return hash.startsWith(SHARE_HASH_PREFIX) ? hash.slice(SHARE_HASH_PREFIX.length) : null;
  } catch {
    return null;
  }
}

async function decodeSharedHash<T>(raw: string): Promise<Partial<T> | null> {
  const res = await decodeShareState(raw);
  if (!res.success) {
    if (process.env.NODE_ENV !== 'production') console.warn('Failed to parse shared state from URL hash', res.error);
    return null;
  }
  const decoded = res.data;
  return decoded && typeof decoded === 'object' && !Array.isArray(decoded) ? (decoded as Partial<T>) : null;
}

function omitTopLevelKeys(state: unknown, keys: readonly string[]): unknown {
  if (!state || typeof state !== 'object' || Array.isArray(state) || keys.length === 0) return state;
  const omit = new Set(keys);
  return Object.fromEntries(Object.entries(state).filter(([k]) => !omit.has(k)));
}

export function useWorkspaces<T>(
  defaultState: T,
  defaultNamePrefix = 'Tab',
  storageKey?: string,
  options?: UseWorkspacesOptions
) {
  const persistence = options?.persistence ?? 'session';
  const persistToSession = persistence === 'session';
  const [mounted, setMounted] = useState(false);

  const createNewWorkspace = useCallback((id: string, name: string): Workspace<T> => ({
    id,
    name,
    state: deepClone(defaultState)
  }), [defaultState]);

  const [workspaces, setWorkspaces] = useState<Workspace<T>[]>([
    createNewWorkspace('default-ssr-id', `${defaultNamePrefix} 1`)
  ]);

  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('default-ssr-id');

  // Hydrate from tab-scoped session storage and URL Hash once on client
  useEffect(() => {
    let cancelled = false;
    // Incoming state (a #share= link or a cross-tool handoff) is read synchronously and
    // cleared on the next tick, so a StrictMode double-run of this effect sees it on both passes.
    const incoming: { name: string; state: Partial<T> }[] = [];

    // #share= payloads may be compressed (async decode), so only the raw string is read here.
    const sharedRaw = readSharedHashRaw();
    if (sharedRaw !== null) {
      // Clear hash so it doesn't persist on reload
      setTimeout(() => window.history.replaceState(null, '', window.location.pathname + window.location.search), 0);
    }

    const handoff = storageKey ? readToolHandoff<T>(storageKey) : null;
    if (handoff && storageKey) {
      incoming.push(handoff);
      setTimeout(() => clearToolHandoff(storageKey), 0);
    }

    // `?input=` deep link — only for tools whose state has an `input` string field
    const linked = !handoff && typeof (defaultState as Record<string, unknown> | null)?.input === 'string'
      ? prefillFromSearch(window.location.search)
      : null;
    if (linked) {
      incoming.push({ name: 'From link', state: { input: linked.input } as unknown as Partial<T> });
      scheduleStripPrefillParam();
    }

    (async () => {
      let hydratedWorkspaces = [createNewWorkspace(crypto.randomUUID(), `${defaultNamePrefix} 1`)];
      let hydratedActiveId = hydratedWorkspaces[0].id;

      if (storageKey) {
        // Secrets must never outlive the tab in localStorage/IndexedDB: drop
        // copies written by older versions before reading tab-scoped state.
        purgeLegacyWorkspaceLocalStorage(storageKey);
        void purgeLegacyWorkspaceIndexedDb(storageKey);

        if (persistToSession) {
          const stored = readSessionWorkspaces<T>(storageKey);
          if (stored && stored.length > 0) {
            hydratedWorkspaces = stored;
            hydratedActiveId = stored[0].id;
          }

          const storedActive = readSessionActiveWorkspace(storageKey);
          if (storedActive && hydratedWorkspaces.some((w) => w.id === storedActive)) {
            hydratedActiveId = storedActive;
          }
        }
      }

      const shared = sharedRaw !== null ? await decodeSharedHash<T>(sharedRaw) : null;
      if (shared) incoming.unshift({ name: 'Shared Tab', state: shared });

      // Incoming state opens as new active tab(s), keeping the user's existing tabs
      for (const item of incoming) {
        const newId = crypto.randomUUID();
        hydratedWorkspaces = [...hydratedWorkspaces, { id: newId, name: item.name, state: { ...deepClone(defaultState), ...item.state } }];
        hydratedActiveId = newId;
      }

      if (!cancelled) {
        setWorkspaces(hydratedWorkspaces);
        setActiveWorkspaceId(hydratedActiveId);
        setMounted(true);
      }
    })();
    return () => { cancelled = true; };
  }, [storageKey, persistToSession, createNewWorkspace, defaultNamePrefix, defaultState]);

  // Reset in-memory workspaces when the 1-hour inactivity timeout fires
  useEffect(() => {
    const handleInactivityClear = () => {
      const freshId = crypto.randomUUID();
      setWorkspaces([createNewWorkspace(freshId, `${defaultNamePrefix} 1`)]);
      setActiveWorkspaceId(freshId);
    };
    window.addEventListener(INACTIVITY_CLEAR_EVENT, handleInactivityClear);
    return () => window.removeEventListener(INACTIVITY_CLEAR_EVENT, handleInactivityClear);
  }, [createNewWorkspace, defaultNamePrefix]);

  // Keep the latest snapshot in a ref so it can be flushed on unmount/navigation.
  const latestSnapshot = React.useRef({ workspaces, activeWorkspaceId });
  const hydratedRef = React.useRef(false);
  const persistTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    latestSnapshot.current = { workspaces, activeWorkspaceId };
  }, [workspaces, activeWorkspaceId]);

  const persistSnapshot = React.useCallback(() => {
    if (!storageKey || !persistToSession) return;
    const snapshot = latestSnapshot.current;
    writeSessionWorkspaces(storageKey, snapshot.workspaces);
    writeSessionActiveWorkspace(storageKey, snapshot.activeWorkspaceId);
  }, [storageKey, persistToSession]);

  // Persist tab-scoped workspaces after a short debounce (sessionStorage is synchronous).
  useEffect(() => {
    if (!mounted || !storageKey || !persistToSession) return;
    hydratedRef.current = true;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      persistTimer.current = null;
      persistSnapshot();
    }, 300);
    return () => {
      if (persistTimer.current) {
        clearTimeout(persistTimer.current);
        persistTimer.current = null;
      }
    };
  }, [workspaces, activeWorkspaceId, mounted, storageKey, persistToSession, persistSnapshot]);

  // Flush immediately when the tool unmounts (SPA navigation) or the tab is hidden,
  // so edits made inside the debounce window are not lost.
  useEffect(() => {
    if (!storageKey || !persistToSession) return;
    const flush = () => {
      if (hydratedRef.current) persistSnapshot();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [storageKey, persistToSession, persistSnapshot]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  const addWorkspace = useCallback(() => {
    setWorkspaces((prev) => {
      const newId = crypto.randomUUID();
      const newName = nextTabName(defaultNamePrefix, prev.map((w) => w.name));
      const newW = createNewWorkspace(newId, newName);
      setActiveWorkspaceId(newId);
      return [...prev, newW];
    });
  }, [createNewWorkspace, defaultNamePrefix]);

  const removeWorkspace = useCallback((id: string) => {
    setWorkspaces((prev) => {
      if (prev.length === 1) {
        // If it's the last workspace, create a new clean one instead of leaving it empty
        const newId = crypto.randomUUID();
        const newW = createNewWorkspace(newId, `${defaultNamePrefix} 1`);
        setActiveWorkspaceId(newId);
        return [newW];
      }
      
      const idx = prev.findIndex((w) => w.id === id);
      const filtered = prev.filter((w) => w.id !== id);
      
      if (id === activeWorkspaceId) {
        const nextActive = filtered[Math.min(idx, filtered.length - 1)];
        setActiveWorkspaceId(nextActive.id);
      }
      
      return filtered;
    });
  }, [activeWorkspaceId, createNewWorkspace, defaultNamePrefix]);

  const renameWorkspace = useCallback((id: string, name: string) => {
    setWorkspaces((prev) =>
      prev.map((w) => (w.id === id ? { ...w, name: normalizeTabName(name, w.name) } : w))
    );
  }, []);

  const updateWorkspaceState = useCallback((id: string, partialState: Partial<T>) => {
    setWorkspaces((prev) => 
      prev.map((w) => 
        w.id === id ? { ...w, state: { ...w.state, ...partialState } } : w
      )
    );
  }, []);

  const updateActiveWorkspace = useCallback((partialState: Partial<T>) => {
    updateWorkspaceState(activeWorkspaceId, partialState);
  }, [activeWorkspaceId, updateWorkspaceState]);

  const copyShareLink = useCallback(async (omitKeys?: readonly string[]) => {
    // Also used directly as an onClick handler, so ignore a non-array (event) argument.
    const keys = Array.isArray(omitKeys) ? omitKeys : DEFAULT_SHARE_OMIT_KEYS;
    try {
      const encoded = await encodeShareState(omitTopLevelKeys(activeWorkspace.state, keys));
      if (!encoded.success) {
        toast({ type: 'error', message: 'Failed to generate share link.' });
        return;
      }
      const url = new URL(window.location.href);
      url.hash = `share=${encoded.data}`;
      const link = url.toString();

      if (link.length > MAX_SHARE_URL_LENGTH) {
        toast({ type: 'error', message: 'Too large to share as a link — try Download instead.' });
        return;
      }

      await navigator.clipboard.writeText(link);
      toast({ type: 'success', message: 'Shareable link copied to clipboard!' });
    } catch {
      toast({ type: 'error', message: 'Failed to generate share link.' });
    }
  }, [activeWorkspace.state]);

  return {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    setActiveWorkspaceId,
    addWorkspace,
    removeWorkspace,
    renameWorkspace,
    updateWorkspaceState,
    updateActiveWorkspace,
    copyShareLink
  };
}
