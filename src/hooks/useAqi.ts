/**
 * src/hooks/useAqi.ts
 * React hook that fetches and returns AQI data for the current city.
 * Handles loading, error, caching, and AbortController cleanup.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchAqi } from '../features/aqi/aqiService';
import type { AqiData, UserPreferences } from '../types';

interface UseAqiResult {
  aqiData: AqiData | null;
  isStale: boolean;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

/**
 * Fetches AQI data whenever the user's city changes.
 * Cancels stale requests automatically and falls back to cached data when offline.
 *
 * @param prefs - User preferences (city + coordinates)
 */
export function useAqi(prefs: UserPreferences | null): UseAqiResult {
  const [aqiData, setAqiData] = useState<AqiData | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchTick, setFetchTick] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const refetch = useCallback(() => {
    setFetchTick(t => t + 1);
  }, []);

  useEffect(() => {
    if (!prefs) return;

    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    fetchAqi(prefs.latitude, prefs.longitude, prefs.city, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setAqiData(result.data);
        setIsStale(result.isStale);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Failed to fetch air quality data.';
        setError(msg);
        setIsLoading(false);
      });

    return (): void => {
      controller.abort();
    };
    // fetchTick is intentionally included to allow manual refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs?.city, prefs?.latitude, prefs?.longitude, fetchTick]);

  return { aqiData, isStale, isLoading, error, refetch };
}
