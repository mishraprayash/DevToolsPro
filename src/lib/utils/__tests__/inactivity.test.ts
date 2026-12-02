import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  INACTIVITY_TIMEOUT_MS,
  clearHandoffSessionStorage,
  createInactivityMonitor,
} from '../inactivity';

describe('inactivity utilities', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('defaults inactivity timeout to 1 hour', () => {
    expect(INACTIVITY_TIMEOUT_MS).toBe(60 * 60 * 1000);
  });

  it('fires onTimeout after 1 hour of inactivity and resets on activity', () => {
    const onTimeout = vi.fn();
    const monitor = createInactivityMonitor(onTimeout, INACTIVITY_TIMEOUT_MS);

    // 45 minutes pass, then user interacts
    vi.advanceTimersByTime(45 * 60 * 1000);
    expect(onTimeout).not.toHaveBeenCalled();

    monitor.recordActivity();

    // Another 45 minutes pass (only 45m since last activity -> should not fire)
    vi.advanceTimersByTime(45 * 60 * 1000);
    expect(onTimeout).not.toHaveBeenCalled();

    // Remaining 15 minutes pass (1h since last activity -> fires)
    vi.advanceTimersByTime(15 * 60 * 1000);
    expect(onTimeout).toHaveBeenCalledTimes(1);

    monitor.stop();
  });

  it('does not fire after stop()', () => {
    const onTimeout = vi.fn();
    const monitor = createInactivityMonitor(onTimeout, 1000);
    monitor.stop();
    vi.advanceTimersByTime(5000);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it('clears only devtools-handoff-* keys from sessionStorage', () => {
    const store = new Map<string, string>([
      ['devtools-handoff-jwt', '{"name":"x"}'],
      ['devtools-handoff-json', '{"name":"y"}'],
      ['unrelated-key', 'keep-me'],
    ]);
    const mockSessionStorage = {
      get length() {
        return store.size;
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    vi.stubGlobal('window', { sessionStorage: mockSessionStorage });

    clearHandoffSessionStorage();

    expect(store.has('devtools-handoff-jwt')).toBe(false);
    expect(store.has('devtools-handoff-json')).toBe(false);
    expect(store.get('unrelated-key')).toBe('keep-me');
  });
});
