import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  readSessionWorkspaces,
  writeSessionWorkspaces,
  readSessionActiveWorkspace,
  writeSessionActiveWorkspace,
  clearWorkspaceSessionStorage,
  purgeLegacyWorkspaceLocalStorage,
} from '../workspaceSession';

interface MemoryStorage {
  storage: Storage;
  data: Map<string, string>;
}

function createMemoryStorage(): MemoryStorage {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
  return { storage, data };
}

describe('workspaceSession', () => {
  let session: MemoryStorage;
  let local: MemoryStorage;

  beforeEach(() => {
    session = createMemoryStorage();
    local = createMemoryStorage();
    vi.stubGlobal('sessionStorage', session.storage);
    vi.stubGlobal('localStorage', local.storage);
  });

  afterEach(() => {
    clearWorkspaceSessionStorage();
    vi.unstubAllGlobals();
  });

  it('writes workspaces to sessionStorage and reads them back', () => {
    const workspaces = [{ id: 'tab-1', name: 'JSON 1', state: { input: 'secret' } }];

    writeSessionWorkspaces('json', workspaces);

    expect(JSON.parse(session.data.get('devtools-session-workspaces-json')!)).toEqual(workspaces);
    expect(readSessionWorkspaces('json')).toEqual(workspaces);
  });

  it('parses workspaces that are already in sessionStorage', () => {
    const workspaces = [{ id: 'tab-2', name: 'Encoder 1', state: { input: 'abc' } }];
    session.data.set('devtools-session-workspaces-encoder', JSON.stringify(workspaces));

    expect(readSessionWorkspaces('encoder')).toEqual(workspaces);
  });

  it('ignores malformed or empty workspace payloads', () => {
    session.data.set('devtools-session-workspaces-broken', '{not json');
    session.data.set('devtools-session-workspaces-empty', '[]');

    expect(readSessionWorkspaces('broken')).toBeNull();
    expect(readSessionWorkspaces('empty')).toBeNull();
  });

  it('persists and reads the active workspace id', () => {
    writeSessionActiveWorkspace('json', 'tab-2');
    expect(session.data.get('devtools-session-active-workspace-json')).toBe('tab-2');
    expect(readSessionActiveWorkspace('json')).toBe('tab-2');

    session.data.set('devtools-session-active-workspace-encoder', 'tab-9');
    expect(readSessionActiveWorkspace('encoder')).toBe('tab-9');
  });

  it('falls back to the in-memory cache when sessionStorage is full', () => {
    const throwing = {
      ...session.storage,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    } as Storage;
    vi.stubGlobal('sessionStorage', throwing);

    const workspaces = [{ id: 'tab-3', name: 'JSON 1', state: { input: 'large' } }];
    expect(() => writeSessionWorkspaces('quota', workspaces)).not.toThrow();
    expect(readSessionWorkspaces('quota')).toEqual(workspaces);
  });

  it('clears only workspace keys from sessionStorage', () => {
    session.data.set('devtools-session-workspaces-json', '[]');
    session.data.set('devtools-session-active-workspace-json', 'tab-1');
    session.data.set('devtools-handoff-json', '{"name":"x"}');
    session.data.set('unrelated-key', 'keep-me');

    clearWorkspaceSessionStorage();

    expect(session.data.has('devtools-session-workspaces-json')).toBe(false);
    expect(session.data.has('devtools-session-active-workspace-json')).toBe(false);
    expect(session.data.get('devtools-handoff-json')).toBe('{"name":"x"}');
    expect(session.data.get('unrelated-key')).toBe('keep-me');
  });

  it('purges legacy localStorage workspace keys without touching other keys', () => {
    local.data.set('devtools-workspaces-json', '[]');
    local.data.set('devtools-active-workspace-json', 'tab-1');
    local.data.set('devtools-workspaces-encoder', '[]');
    local.data.set('devtools-storage', '{"theme":"dark"}');
    local.data.set('unrelated-key', 'keep-me');

    purgeLegacyWorkspaceLocalStorage('json');

    expect(local.data.has('devtools-workspaces-json')).toBe(false);
    expect(local.data.has('devtools-active-workspace-json')).toBe(false);
    expect(local.data.has('devtools-workspaces-encoder')).toBe(true);
    expect(local.data.get('devtools-storage')).toBe('{"theme":"dark"}');

    purgeLegacyWorkspaceLocalStorage();

    expect(local.data.has('devtools-workspaces-encoder')).toBe(false);
    expect(local.data.get('devtools-storage')).toBe('{"theme":"dark"}');
    expect(local.data.get('unrelated-key')).toBe('keep-me');
  });
});
