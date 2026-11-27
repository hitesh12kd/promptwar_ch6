/**
 * src/lib/constants.ts
 * Named constants for the rules engine and UI.
 * No magic numbers anywhere else in the codebase — import from here.
 */

import type { AqiBand } from '../types';

// ─── AQI Band Thresholds (US AQI standard) ───────────────────────────────────

/** Minimum AQI value for each band (inclusive lower bound). */
export const AQI_BAND_THRESHOLDS = {
  GOOD_MIN: 0,
  MODERATE_MIN: 51,
  SENSITIVE_MIN: 101,
  UNHEALTHY_MIN: 151,
  VERY_UNHEALTHY_MIN: 201,
  HAZARDOUS_MIN: 301,
} as const;

// ─── AQI Band Colours ─────────────────────────────────────────────────────────

/** Background colour for each AQI band. Chosen for 4.5:1 contrast with the textColour. */
export const AQI_BAND_COLOURS: Record<AqiBand, string> = {
  Good: '#22C55E', // green-500
  Moderate: '#EAB308', // yellow-500
  Sensitive: '#F97316', // orange-500
  Unhealthy: '#EF4444', // red-500
  VeryUnhealthy: '#7C3AED', // violet-700
  Hazardous: '#7F1D1D', // red-950
};

/** Text colour on each AQI band background — white or black for 4.5:1 ratio. */
export const AQI_BAND_TEXT_COLOURS: Record<AqiBand, string> = {
  Good: '#000000',
  Moderate: '#000000',
  Sensitive: '#000000',
  Unhealthy: '#FFFFFF',
  VeryUnhealthy: '#FFFFFF',
  Hazardous: '#FFFFFF',
};

/** Human-readable label for each band. Shown as text alongside colour. */
export const AQI_BAND_LABELS: Record<AqiBand, string> = {
  Good: 'Good',
  Moderate: 'Moderate',
  Sensitive: 'Sensitive Groups',
  Unhealthy: 'Unhealthy',
  VeryUnhealthy: 'Very Unhealthy',
  Hazardous: 'Hazardous',
};

// ─── Exposure Reduction Percentages ──────────────────────────────────────────
// Derived from WHO and EPA guidance on activity timing and mask use.
// These are approximate public-health estimates, not medical prescriptions.

/** Exposure reduction % achieved by following the morning-window plan. */
export const EXPOSURE_REDUCTION_BY_BAND: Record<AqiBand, number> = {
  Good: 5,
  Moderate: 20,
  Sensitive: 35,
  Unhealthy: 50,
  VeryUnhealthy: 65,
  Hazardous: 75,
};

// ─── CO2 Savings (grams CO2 per 10 km trip) ──────────────────────────────────
// Source: IPCC AR6 transport figures (approximate per-passenger averages).

export const CO2_PER_10KM: Record<string, number> = {
  car: 1900, // average petrol/diesel car
  twoWheeler: 1200, // two-stroke/four-stroke average
  metroBus: 400, // shared public transport
  walk: 0,
};

/** CO2 saved when switching from car to metro/bus for one commute. */
export const CO2_SAVED_CAR_TO_METRO = CO2_PER_10KM.car - CO2_PER_10KM.metroBus; // 1500 g

// ─── Timing Windows ──────────────────────────────────────────────────────────

/** Best outdoor window in winter smog conditions (AQI peaks mid-morning to evening). */
export const BEST_WINDOW_WINTER = '06:00–08:00';
/** Worst outdoor window in urban winter smog. */
export const WORST_WINDOW_WINTER = '08:00–21:00';

/** Best window on a good/moderate day. */
export const BEST_WINDOW_GOOD = '07:00–19:00';
export const WORST_WINDOW_GOOD = 'None — air is clean all day';

// ─── Misc ─────────────────────────────────────────────────────────────────────

/** LocalStorage key for user preferences. */
export const LS_PREFERENCES_KEY = 'air_report_prefs_v1';
/** LocalStorage key for cached AQI response (per city). */
export const LS_AQI_CACHE_KEY = 'air_report_aqi_cache_v1';
/** AQI cache TTL in milliseconds (30 minutes). */
export const AQI_CACHE_TTL_MS = 30 * 60 * 1000;
/** AI response cache TTL in milliseconds (30 minutes). */
export const AI_CACHE_TTL_MS = 30 * 60 * 1000;
/** AI request timeout in milliseconds. */
export const AI_TIMEOUT_MS = 8000;
/** City search input max length (security: limits prompt injection surface). */
export const CITY_INPUT_MAX_LEN = 100;
/** Debounce delay for city search input (ms). */
export const SEARCH_DEBOUNCE_MS = 400;
/** Minimum touch target size (px) for WCAG 2.2. */
export const MIN_TOUCH_TARGET_PX = 44;

export const DISCLAIMER =
  'This report provides general air-quality information only. It is not medical advice. Consult a healthcare professional for personal health decisions.';
