/**
 * src/lib/cache.ts
 * Thin cache layer over localStorage.
 * Stores AQI data and AI responses with a TTL.
 * No personal data stored beyond city name and preferences.
 */

import { AQI_CACHE_TTL_MS, AI_CACHE_TTL_MS, LS_AQI_CACHE_KEY } from './constants';
import type { AqiData } from '../types';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/** LocalStorage key for AI plan cache. */
const AI_CACHE_KEY = 'air_report_ai_cache_v1';

// ─── Generic ──────────────────────────────────────────────────────────────────

function readCache<T>(key: string, allowExpired = false): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw) as CacheEntry<T>;
    if (!allowExpired && Date.now() > entry.expiresAt) {
      return null;
    }
    return entry.value;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T, ttlMs: number): void {
  try {
    const entry: CacheEntry<T> = { value, expiresAt: Date.now() + ttlMs };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // localStorage quota exceeded or unavailable — fail silently
  }
}

// ─── AQI Cache ────────────────────────────────────────────────────────────────

interface AqiCacheMap {
  [cityKey: string]: AqiData;
}

/**
 * Returns cached AQI data for a city if still fresh.
 *
 * @param cityKey - Lowercase city name used as cache key
 */
export function getCachedAqi(cityKey: string): AqiData | null {
  const map = readCache<AqiCacheMap>(LS_AQI_CACHE_KEY);
  if (!map) return null;
  return map[cityKey.toLowerCase()] ?? null;
}

/**
 * Returns the last cached AQI data even if past TTL (for offline fallback).
 *
 * @param cityKey - Lowercase city name used as cache key
 */
export function getStaleCachedAqi(cityKey: string): AqiData | null {
  const map = readCache<AqiCacheMap>(LS_AQI_CACHE_KEY, true);
  if (!map) return null;
  return map[cityKey.toLowerCase()] ?? null;
}

/**
 * Stores AQI data in cache for 30 minutes.
 *
 * @param cityKey - Lowercase city name
 * @param data    - Validated AQI data
 */
export function setCachedAqi(cityKey: string, data: AqiData): void {
  const existing = readCache<AqiCacheMap>(LS_AQI_CACHE_KEY) ?? {};
  existing[cityKey.toLowerCase()] = data;
  writeCache(LS_AQI_CACHE_KEY, existing, AQI_CACHE_TTL_MS);
}

// ─── AI Response Cache ────────────────────────────────────────────────────────

interface AiCacheMap {
  [inputHash: string]: string;
}

/**
 * Returns cached AI plan text for a given input hash.
 *
 * @param hash - Deterministic hash of the AI input object
 */
export function getCachedAiPlan(hash: string): string | null {
  const map = readCache<AiCacheMap>(AI_CACHE_KEY);
  if (!map) return null;
  return map[hash] ?? null;
}

/**
 * Stores an AI plan response string under its input hash.
 *
 * @param hash     - Deterministic input hash
 * @param response - Raw JSON string from AI
 */
export function setCachedAiPlan(hash: string, response: string): void {
  const existing = readCache<AiCacheMap>(AI_CACHE_KEY) ?? {};
  existing[hash] = response;
  writeCache(AI_CACHE_KEY, existing, AI_CACHE_TTL_MS);
}

/**
 * Simple deterministic hash of an object (not cryptographic).
 * Used to deduplicate AI calls with identical inputs.
 */
export function hashObject(obj: unknown): string {
  const str = JSON.stringify(obj);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return hash.toString(36);
}
