import { describe, it, expect, beforeEach, vi } from 'vitest';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('useAppStore secret-safe persistence', () => {
  beforeEach(() => {
    vi.resetModules();
    const mem = createMemoryStorage();
    vi.stubGlobal('localStorage', mem);
    vi.stubGlobal('window', { localStorage: mem });
  });

  it('keeps history in memory only and never writes it to localStorage', async () => {
    const { useAppStore } = await import('../useStore');

    useAppStore.getState().addHistoryItem(
      'curl-converter',
      'curl -H "Authorization: Bearer super-secret-token" https://api.example.com',
      'fetch("https://api.example.com")'
    );

    expect(useAppStore.getState().history['curl-converter']).toHaveLength(1);

    const raw = localStorage.getItem('devtools-storage');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.state).not.toHaveProperty('history');
    expect(raw).not.toContain('super-secret-token');
  });

  it('strips legacy history when migrating from v1 devtools-storage', async () => {
    localStorage.setItem(
      'devtools-storage',
      JSON.stringify({
        version: 1,
        state: {
          theme: 'light',
          recentTools: ['jwt'],
          favorites: ['json'],
          history: {
            'curl-converter': [{ id: '1', timestamp: 1, input: 'secret', output: 'out' }],
          },
        },
      })
    );

    const { useAppStore } = await import('../useStore');
    // Allow async/microtask rehydration if any
    await Promise.resolve();

    expect(useAppStore.getState().theme).toBe('light');
    expect(useAppStore.getState().history).toEqual({});

    const migrated = JSON.parse(localStorage.getItem('devtools-storage')!);
    expect(migrated.state).not.toHaveProperty('history');
  });

  it('clearAllHistory wipes all in-memory history across tools', async () => {
    const { useAppStore } = await import('../useStore');

    useAppStore.getState().addHistoryItem('json', '{"secret":1}', '{}');
    useAppStore.getState().addHistoryItem('curl-converter', 'curl -H "Auth: x"', 'fetch()');
    expect(Object.keys(useAppStore.getState().history)).toHaveLength(2);

    useAppStore.getState().clearAllHistory();
    expect(useAppStore.getState().history).toEqual({});
  });
});
