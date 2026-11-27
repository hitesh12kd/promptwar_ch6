/**
 * src/lib/storage.ts
 * Typed localStorage helpers for user preferences.
 * No personal data stored beyond city name and lifestyle preferences.
 */

import { LS_PREFERENCES_KEY } from './constants';
import type { UserPreferences } from '../types';

/**
 * Loads user preferences from localStorage.
 * Returns null if nothing is saved or the stored JSON is malformed.
 */
export function loadPreferences(): UserPreferences | null {
  try {
    const raw = localStorage.getItem(LS_PREFERENCES_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserPreferences;
  } catch {
    return null;
  }
}

/**
 * Saves user preferences to localStorage.
 * Silently ignores quota errors (the app still works without persistence).
 */
export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(LS_PREFERENCES_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clears all stored preferences (used for "reset" / "change city").
 */
export function clearPreferences(): void {
  try {
    localStorage.removeItem(LS_PREFERENCES_KEY);
  } catch {
    // Ignore
  }
}

const ROUTINE_KEY = 'air_report_saved_routine_v1';

/** Loads the date string (YYYY-MM-DD) when the user last added today's plan to their routine. */
export function isRoutineSavedToday(): boolean {
  try {
    const today = new Date().toISOString().slice(0, 10);
    return localStorage.getItem(ROUTINE_KEY) === today;
  } catch {
    return false;
  }
}

/** Marks today's plan as saved to the user's routine in localStorage. */
export function saveRoutineForToday(): void {
  try {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem(ROUTINE_KEY, today);
  } catch {
    // Ignore storage errors
  }
}
