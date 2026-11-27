/**
 * src/features/aqi/__tests__/aqiService.test.ts
 * Tests for Open-Meteo AQI & Geocoding client, caching, and offline fallback.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchAqi, searchCities } from '../aqiService';
import { setCachedAqi, getStaleCachedAqi } from '../../../lib/cache';
import { buildAqiData } from '../../../lib/rulesEngine';
import { AQI_CACHE_TTL_MS } from '../../../lib/constants';

describe('aqiService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('fetches and validates Open-Meteo AQI response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          latitude: 28.6,
          longitude: 77.2,
          timezone: 'Asia/Kolkata',
          timezone_abbreviation: 'GMT+5:30',
          utc_offset_seconds: 19800,
          current_units: {
            time: 'iso8601',
            interval: 'seconds',
            pm10: 'μg/m³',
            pm2_5: 'μg/m³',
            us_aqi: 'USAQI',
          },
          current: {
            time: '2026-11-27T17:30',
            interval: 3600,
            pm10: 121.1,
            pm2_5: 119.7,
            us_aqi: 217,
          },
        }),
        { status: 200 }
      )
    );

    const res = await fetchAqi(28.6, 77.2, 'Delhi');
    expect(res.isStale).toBe(false);
    expect(res.data.aqi).toBe(217);
    expect(res.data.band).toBe('VeryUnhealthy');
    expect(getStaleCachedAqi('Delhi')?.aqi).toBe(217);
  });

  it('falls back to stale cached AQI when offline/fetch fails', async () => {
    vi.useFakeTimers();
    const oldData = buildAqiData(185, 90, 110, '2026-11-27T12:00');
    setCachedAqi('Delhi', oldData);

    // Advance past 30 min cache TTL
    vi.advanceTimersByTime(AQI_CACHE_TTL_MS + 5000);

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const res = await fetchAqi(28.6, 77.2, 'Delhi');
    expect(res.isStale).toBe(true);
    expect(res.data.aqi).toBe(185);
  });

  it('searches cities via Open-Meteo Geocoding API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 1,
              name: 'Delhi',
              latitude: 28.65,
              longitude: 77.23,
              country: 'India',
              country_code: 'IN',
            },
          ],
        }),
        { status: 200 }
      )
    );

    const controller = new AbortController();
    const results = await searchCities('Delhi', controller.signal);
    expect(results).toHaveLength(1);
    expect(results[0].name).toBe('Delhi');
  });
});
