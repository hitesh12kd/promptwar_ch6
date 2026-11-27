/**
 * src/features/aqi/aqiService.ts
 * Data-fetching layer for Open-Meteo Air Quality API.
 * Handles fetch, response validation, caching, and AbortController timeout.
 */

import { validateAqiResponse, validateGeoResponse } from '../../lib/validate';
import { buildAqiData } from '../../lib/rulesEngine';
import { getCachedAqi, getStaleCachedAqi, setCachedAqi } from '../../lib/cache';
import type { AqiData, OpenMeteoGeoResult } from '../../types';

/** Open-Meteo Air Quality API base URL. */
const AQI_BASE_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
/** Open-Meteo Geocoding API base URL. */
const GEO_BASE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
/** Fetch timeout in milliseconds. */
const FETCH_TIMEOUT_MS = 10_000;

export interface FetchAqiResult {
  data: AqiData;
  isStale: boolean;
}

/**
 * Fetches current AQI data for a location from Open-Meteo.
 * Uses a 30-minute cache to avoid redundant requests, and falls back
 * to stale cached data when offline or when the network fails.
 *
 * @param lat - Latitude
 * @param lon - Longitude
 * @param cityKey - Lowercase city name used as cache key
 * @param externalSignal - Optional AbortSignal from caller for cancellation
 * @returns FetchAqiResult containing validated AqiData and staleness flag
 * @throws Error if the fetch fails and no cached data exists
 */
export async function fetchAqi(
  lat: number,
  lon: number,
  cityKey: string,
  externalSignal?: AbortSignal
): Promise<FetchAqiResult> {
  // Check fresh cache first
  const cached = getCachedAqi(cityKey);
  if (cached) return { data: cached, isStale: false };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const onExternalAbort = (): void => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    const url = new URL(AQI_BASE_URL);
    url.searchParams.set('latitude', lat.toFixed(4));
    url.searchParams.set('longitude', lon.toFixed(4));
    url.searchParams.set('current', 'pm10,pm2_5,us_aqi');
    url.searchParams.set('timezone', 'auto');

    const response = await fetch(url.toString(), { signal: controller.signal });
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);

    if (!response.ok) {
      throw new Error(`AQI API returned ${response.status}: ${response.statusText}`);
    }

    const raw: unknown = await response.json();
    const validated = validateAqiResponse(raw);

    const data = buildAqiData(
      Math.round(validated.current.us_aqi),
      validated.current.pm2_5,
      validated.current.pm10,
      validated.current.time
    );

    setCachedAqi(cityKey, data);
    return { data, isStale: false };
  } catch (err) {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);

    if (externalSignal?.aborted) {
      throw err;
    }

    // Offline / network failure fallback: return last cached report if available
    const stale = getStaleCachedAqi(cityKey);
    if (stale) {
      return { data: stale, isStale: true };
    }

    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AQI request timed out. Check your internet connection.');
    }
    throw err;
  }
}

/**
 * Searches for cities matching a query string using Open-Meteo Geocoding API.
 * Results are limited to 5 to keep the UI clean.
 *
 * @param query - User-supplied city name (already sanitised before calling)
 * @param signal - AbortController signal for cancelling stale requests
 * @returns Array of geocoding results (may be empty)
 */
export async function searchCities(
  query: string,
  signal: AbortSignal
): Promise<OpenMeteoGeoResult[]> {
  if (query.length < 2) return [];

  const url = new URL(GEO_BASE_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url.toString(), { signal });

  if (!response.ok) {
    throw new Error(`Geocoding API returned ${response.status}`);
  }

  const raw: unknown = await response.json();
  const validated = validateGeoResponse(raw);

  return validated.results ?? [];
}

/**
 * Gets the user's location via the Geolocation API.
 * Only called on explicit user action (button click) — never automatically.
 *
 * @returns Coordinates object
 * @throws Error if the user denies permission or geolocation is unavailable
 */
export function getUserLocation(): Promise<GeolocationCoordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve(pos.coords),
      err => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location access was denied. Please search for your city instead.'));
        } else {
          reject(new Error('Could not get your location. Please search for your city.'));
        }
      },
      { timeout: 10_000, maximumAge: 300_000 }
    );
  });
}
