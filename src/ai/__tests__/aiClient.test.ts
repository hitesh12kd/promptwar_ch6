/**
 * src/ai/__tests__/aiClient.test.ts
 * Tests for the AI client: success, timeout, bad JSON, schema failure, caching.
 * All fetch calls are mocked — no real network calls in tests.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchAiPlan, buildAiFacts } from '../aiClient';
import type { RulesOutput } from '../../types';

// ─── Helper: build a minimal valid rules plan ─────────────────────────────────

function makePlan(): RulesOutput {
  return {
    verdict: 'Unhealthy air. Follow the plan.',
    slots: [
      {
        time: 'Morning',
        window: '06:00–08:00',
        action: 'Stay indoors.',
        why: 'High PM2.5.',
        impact: '-50%',
      },
      {
        time: 'Noon',
        window: '12:00–14:00',
        action: 'Eat indoors.',
        why: 'Peaks midday.',
        impact: '-25%',
      },
      {
        time: 'Evening',
        window: '18:00–21:00',
        action: 'No outdoor jog.',
        why: 'Evening inversion.',
        impact: '-30%',
      },
    ],
    indoor: [
      { tip: 'Keep windows shut.', impact: '-50% PM2.5' },
      { tip: 'Run HEPA purifier.', impact: '-70% PM2.5' },
      { tip: 'Use exhaust fan.', impact: 'NO2 cleared in 10 min' },
    ],
    swaps: [
      { from: 'Car', to: 'Metro', impact: 'Saves 1500 g CO2' },
      { from: 'LPG without fan', to: 'LPG + fan', impact: 'Removes NO2' },
      { from: 'Incense', to: 'No fragrance', impact: 'Cuts indoor VOCs' },
    ],
    familyNote: 'Stay indoors today.',
    exposureReduction: 50,
    co2SavedGrams: 1500,
    bestOutdoorWindow: '06:00–08:00',
    worstOutdoorWindow: '08:00–21:00',
    maskAdvice: 'Fitted N95 / FFP2 outdoors',
    purifierAdvice: 'High 2h before sleep, then Medium',
    windowsAdvice: 'Keep shut 08:00–20:00 (10m purge at 06:00)',
  };
}

function makeValidAiBody(): string {
  return JSON.stringify({
    verdict: 'AQI 180 — unhealthy. Follow the plan.',
    slots: [
      {
        time: 'Morning',
        window: '06:00–08:00',
        action: 'Stay indoors.',
        why: 'High PM2.5.',
        impact: '-50% exposure',
      },
      {
        time: 'Noon',
        window: '12:00–14:00',
        action: 'Eat indoors.',
        why: 'Peaks midday.',
        impact: '-25% PM2.5',
      },
      {
        time: 'Evening',
        window: '18:00–21:00',
        action: 'No outdoor jog.',
        why: 'Evening inversion.',
        impact: '-30%',
      },
    ],
    indoor: [
      { tip: 'Keep windows shut.', impact: 'Cuts PM2.5 by 50%.' },
      { tip: 'Run HEPA purifier.', impact: 'Reduces PM2.5 by 70%.' },
      { tip: 'Use exhaust fan.', impact: 'Removes NO2 in 10 min.' },
    ],
    swaps: [
      { from: 'Car', to: 'Metro', impact: 'Saves 1500 g CO2.' },
      { from: 'LPG without fan', to: 'LPG + fan', impact: 'Removes NO2.' },
      { from: 'Incense', to: 'No fragrance', impact: 'Cuts indoor VOCs.' },
    ],
    familyNote: 'Stay indoors. This is general information, not medical advice.',
  });
}

// ─── Reset module state between tests ─────────────────────────────────────────

let testClock = 1_700_000_000_000;

beforeEach(() => {
  testClock += 60_000;
  vi.useFakeTimers();
  vi.setSystemTime(testClock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

// ─── buildAiFacts ──────────────────────────────────────────────────────────────

describe('buildAiFacts', () => {
  it('populates all required fields', () => {
    const plan = makePlan();
    const facts = buildAiFacts(
      plan,
      'Delhi',
      180,
      'Unhealthy',
      85,
      120,
      'kidsUnder5',
      'car',
      'lpg'
    );
    expect(facts.city).toBe('Delhi');
    expect(facts.aqi).toBe(180);
    expect(facts.exposureReduction).toBe(50);
    expect(facts.co2SavedGrams).toBe(1500);
    expect(facts.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

// ─── fetchAiPlan: success ──────────────────────────────────────────────────────

describe('fetchAiPlan', () => {
  it('returns validated AI response on success', async () => {
    const mockFetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(makeValidAiBody(), { status: 200 }));

    const plan = makePlan();
    const facts = buildAiFacts(
      plan,
      'Delhi',
      180,
      'Unhealthy',
      85,
      120,
      'adultsOnly',
      'car',
      'lpg'
    );

    // Clear localStorage to bypass cache
    localStorage.clear();

    const result = await fetchAiPlan(facts);
    expect(result).not.toBeNull();
    expect(result?.verdict).toContain('AQI 180');
    expect(result?.slots).toHaveLength(3);
    mockFetch.mockRestore();
  });

  it('returns null on HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Server Error', { status: 500 })
    );
    localStorage.clear();

    const facts = buildAiFacts(
      makePlan(),
      'Delhi',
      180,
      'Unhealthy',
      85,
      120,
      'adultsOnly',
      'metroBus',
      'lpg'
    );
    const result = await fetchAiPlan(facts);
    expect(result).toBeNull();
  });

  it('returns null on bad JSON response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('not json at all', { status: 200 })
    );
    localStorage.clear();

    // Use a different city to avoid cache hit
    const facts = buildAiFacts(
      makePlan(),
      'Mumbai',
      75,
      'Moderate',
      28,
      45,
      'adultsOnly',
      'metroBus',
      'induction'
    );
    const result = await fetchAiPlan(facts);
    expect(result).toBeNull();
  });

  it('returns null when AI response fails schema validation', async () => {
    // Malicious / malformed payload: slots has only 2 items
    const bad = JSON.stringify({
      verdict: 'Ok',
      slots: [
        { time: 'Morning', window: '06:00', action: 'x', why: 'y', impact: 'z' },
        { time: 'Noon', window: '12:00', action: 'x', why: 'y', impact: 'z' },
        // Missing Evening slot
      ],
      indoor: [{ tip: 'a', impact: 'b' }],
      swaps: [],
      familyNote: 'Note.',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(bad, { status: 200 }));
    localStorage.clear();

    const facts = buildAiFacts(
      makePlan(),
      'Chennai',
      120,
      'Sensitive',
      50,
      70,
      'elders',
      'walk',
      'induction'
    );
    const result = await fetchAiPlan(facts);
    expect(result).toBeNull();
  });

  it('strips markdown code fences and parses JSON inside', async () => {
    const withFence = '```json\n' + makeValidAiBody() + '\n```';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(withFence, { status: 200 }));
    localStorage.clear();

    const facts = buildAiFacts(
      makePlan(),
      'Bangalore',
      90,
      'Moderate',
      35,
      55,
      'adultsOnly',
      'metroBus',
      'induction'
    );
    const result = await fetchAiPlan(facts);
    expect(result).not.toBeNull();
    expect(result?.slots).toHaveLength(3);
  });

  it('uses cache on second call with same facts', async () => {
    const mockFetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(makeValidAiBody(), { status: 200 }));
    localStorage.clear();

    const facts = buildAiFacts(
      makePlan(),
      'Kolkata',
      160,
      'Unhealthy',
      75,
      110,
      'adultsOnly',
      'car',
      'lpg'
    );

    await fetchAiPlan(facts);
    // Advance time past cooldown for second call
    vi.advanceTimersByTime(10_000);
    await fetchAiPlan(facts);

    // fetch should only be called once — second call uses cache
    expect(mockFetch).toHaveBeenCalledTimes(1);
    mockFetch.mockRestore();
  });

  it('returns null when AI request times out (8s)', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce((_url: unknown, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });
    localStorage.clear();

    const facts = buildAiFacts(
      makePlan(),
      'Pune',
      140,
      'Sensitive',
      60,
      90,
      'adultsOnly',
      'car',
      'lpg'
    );
    const promise = fetchAiPlan(facts);
    await vi.advanceTimersByTimeAsync(8500);
    const result = await promise;
    expect(result).toBeNull();
  });
});
