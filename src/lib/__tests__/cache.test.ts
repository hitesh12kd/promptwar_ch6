/**
 * src/lib/__tests__/cache.test.ts
 * Unit tests for localStorage cache (fresh TTL, expired stale fallback, hashObject).
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  getCachedAqi,
  getStaleCachedAqi,
  setCachedAqi,
  getCachedAiPlan,
  setCachedAiPlan,
  hashObject,
} from '../cache';
import { buildAqiData } from '../rulesEngine';
import { AQI_CACHE_TTL_MS } from '../constants';

describe('cache', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stores and retrieves fresh AQI data', () => {
    const data = buildAqiData(150, 55, 90, '2026-11-27T17:30');
    setCachedAqi('Delhi', data);
    expect(getCachedAqi('delhi')).toEqual(data);
  });

  it('returns null from getCachedAqi after TTL expires, but keeps data in getStaleCachedAqi', () => {
    const data = buildAqiData(220, 120, 140, '2026-11-27T17:30');
    setCachedAqi('Delhi', data);

    vi.advanceTimersByTime(AQI_CACHE_TTL_MS + 1000);

    expect(getCachedAqi('Delhi')).toBeNull();
    expect(getStaleCachedAqi('Delhi')).toEqual(data);
  });

  it('stores and retrieves AI plan by input hash', () => {
    const hash = hashObject({ city: 'Delhi', aqi: 200 });
    setCachedAiPlan(hash, '{"ok":true}');
    expect(getCachedAiPlan(hash)).toBe('{"ok":true}');
  });

  it('produces different hashes for different objects', () => {
    expect(hashObject({ a: 1 })).not.toBe(hashObject({ a: 2 }));
  });
});
