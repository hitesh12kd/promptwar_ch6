/**
 * src/lib/validate.ts
 * Schema validation for all external data (API responses, LLM output).
 * Uses manual type guards — no external validation library needed.
 * NEVER trust data from outside the app without running it through here first.
 */

import type { OpenMeteoAqiResponse, OpenMeteoGeoResponse, AiPlanResponse } from '../types';

// ─── Type Guard Helpers ───────────────────────────────────────────────────────

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isNumber(v: unknown): v is number {
  return typeof v === 'number' && isFinite(v);
}

function isArray(v: unknown): v is unknown[] {
  return Array.isArray(v);
}

// ─── Open-Meteo AQI API ───────────────────────────────────────────────────────

/**
 * Validates an Open-Meteo Air Quality API response.
 * Returns the typed response or throws a descriptive Error.
 *
 * @param raw - Parsed JSON from the API (unknown type)
 */
export function validateAqiResponse(raw: unknown): OpenMeteoAqiResponse {
  if (!isObject(raw)) throw new Error('AQI response is not an object');

  const { current, latitude, longitude } = raw;

  if (!isObject(current)) throw new Error('AQI response missing "current" object');
  if (!isString(current.time)) throw new Error('AQI response missing current.time');
  if (!isNumber(current.us_aqi)) throw new Error('AQI response missing current.us_aqi');
  if (!isNumber(current.pm2_5)) throw new Error('AQI response missing current.pm2_5');
  if (!isNumber(current.pm10)) throw new Error('AQI response missing current.pm10');
  if (!isNumber(latitude)) throw new Error('AQI response missing latitude');
  if (!isNumber(longitude)) throw new Error('AQI response missing longitude');

  // Validate value ranges
  if (current.us_aqi < 0 || current.us_aqi > 1000)
    throw new Error(`AQI value out of range: ${current.us_aqi}`);

  return raw as unknown as OpenMeteoAqiResponse;
}

// ─── Open-Meteo Geocoding API ─────────────────────────────────────────────────

/**
 * Validates an Open-Meteo Geocoding API response.
 *
 * @param raw - Parsed JSON from the geocoding API
 */
export function validateGeoResponse(raw: unknown): OpenMeteoGeoResponse {
  if (!isObject(raw)) throw new Error('Geo response is not an object');

  if ('results' in raw && raw.results !== undefined) {
    if (!isArray(raw.results)) throw new Error('Geo response results is not an array');
    for (const item of raw.results) {
      if (!isObject(item)) throw new Error('Geo result item is not an object');
      if (!isNumber(item.latitude)) throw new Error('Geo result missing latitude');
      if (!isNumber(item.longitude)) throw new Error('Geo result missing longitude');
      if (!isString(item.name)) throw new Error('Geo result missing name');
    }
  }

  return raw as OpenMeteoGeoResponse;
}

// ─── AI Plan Response ─────────────────────────────────────────────────────────

/** Validates one time slot from AI response. */
function validateSlot(v: unknown, index: number): void {
  if (!isObject(v)) throw new Error(`slot[${index}] is not an object`);
  if (!isString(v.time)) throw new Error(`slot[${index}].time must be a string`);
  if (!isString(v.window)) throw new Error(`slot[${index}].window must be a string`);
  if (!isString(v.action)) throw new Error(`slot[${index}].action must be a string`);
  if (!isString(v.why)) throw new Error(`slot[${index}].why must be a string`);
  if (!isString(v.impact)) throw new Error(`slot[${index}].impact must be a string`);
  // Enforce max lengths to prevent LLM padding attacks
  if (v.action.length > 500) throw new Error(`slot[${index}].action too long`);
  if (v.why.length > 500) throw new Error(`slot[${index}].why too long`);
}

/** Validates one indoor tip. */
function validateIndoorTip(v: unknown, index: number): void {
  if (!isObject(v)) throw new Error(`indoor[${index}] is not an object`);
  if (!isString(v.tip)) throw new Error(`indoor[${index}].tip must be a string`);
  if (!isString(v.impact)) throw new Error(`indoor[${index}].impact must be a string`);
  if (v.tip.length > 400) throw new Error(`indoor[${index}].tip too long`);
}

/** Validates one swap. */
function validateSwap(v: unknown, index: number): void {
  if (!isObject(v)) throw new Error(`swaps[${index}] is not an object`);
  if (!isString(v.from)) throw new Error(`swaps[${index}].from must be a string`);
  if (!isString(v.to)) throw new Error(`swaps[${index}].to must be a string`);
  if (!isString(v.impact)) throw new Error(`swaps[${index}].impact must be a string`);
  if (v.from.length > 200) throw new Error(`swaps[${index}].from too long`);
  if (v.to.length > 200) throw new Error(`swaps[${index}].to too long`);
}

/**
 * Validates an AI plan response against the expected schema.
 * Rejects malicious payloads, missing fields, and oversized strings.
 *
 * @param raw - Parsed JSON from the AI endpoint
 * @returns Validated AiPlanResponse
 * @throws Error if validation fails
 */
export function validateAiResponse(raw: unknown): AiPlanResponse {
  if (!isObject(raw)) throw new Error('AI response is not an object');

  if (!isString(raw.verdict)) throw new Error('AI response missing verdict string');
  if (raw.verdict.length > 500) throw new Error('verdict too long');

  if (!isArray(raw.slots)) throw new Error('AI response missing slots array');
  if (raw.slots.length !== 3) throw new Error(`slots must have 3 items, got ${raw.slots.length}`);
  raw.slots.forEach(validateSlot);

  if (!isArray(raw.indoor)) throw new Error('AI response missing indoor array');
  if (raw.indoor.length !== 3)
    throw new Error(`indoor must have 3 items, got ${raw.indoor.length}`);
  raw.indoor.forEach(validateIndoorTip);

  if (!isArray(raw.swaps)) throw new Error('AI response missing swaps array');
  if (raw.swaps.length !== 3) throw new Error(`swaps must have 3 items, got ${raw.swaps.length}`);
  raw.swaps.forEach(validateSwap);

  if (!isString(raw.familyNote)) throw new Error('AI response missing familyNote string');
  if (raw.familyNote.length > 400) throw new Error('familyNote too long');

  return raw as unknown as AiPlanResponse;
}

// ─── Input Sanitisation ───────────────────────────────────────────────────────

/**
 * Sanitises user-supplied text before it enters any context.
 * - Trims whitespace
 * - Strips ASCII control characters
 * - Enforces max length
 *
 * @param input - Raw user string
 * @param maxLen - Maximum allowed characters (default 100)
 */
export function sanitiseUserInput(input: string, maxLen = 100): string {
  // Remove ASCII control characters (0x00–0x1F, 0x7F)
  // eslint-disable-next-line no-control-regex
  const stripped = input.replace(/[\x00-\x1F\x7F]/g, '').trim();
  return stripped.slice(0, maxLen);
}

/**
 * Checks whether a string could be a prompt injection attempt.
 * Returns true if suspicious patterns are found (for logging/blocking).
 */
export function looksLikeInjection(input: string): boolean {
  const patterns = [
    /ignore (all |previous |above )?instructions/i,
    /system prompt/i,
    /you are now/i,
    /act as/i,
    /jailbreak/i,
    /\bDAN\b/,
  ];
  return patterns.some(p => p.test(input));
}
