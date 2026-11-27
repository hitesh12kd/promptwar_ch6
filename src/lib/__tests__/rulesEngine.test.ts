/**
 * src/lib/__tests__/rulesEngine.test.ts
 * Unit tests for the deterministic rules engine.
 * Covers every AQI band boundary, impact maths, and edge cases.
 */

import { describe, it, expect } from 'vitest';
import {
  classifyAqiBand,
  buildAqiData,
  calcExposureReduction,
  calcCo2Saved,
  getTimingWindows,
  buildTimeSlots,
  buildIndoorTips,
  buildSwaps,
  buildFamilyNote,
  computePlan,
} from '../rulesEngine';
import type { AqiData, UserPreferences } from '../../types';

// ─── Band Classification ──────────────────────────────────────────────────────

describe('classifyAqiBand', () => {
  it('classifies AQI 0 as Good', () => expect(classifyAqiBand(0)).toBe('Good'));
  it('classifies AQI 50 as Good', () => expect(classifyAqiBand(50)).toBe('Good'));
  it('classifies AQI 51 as Moderate', () => expect(classifyAqiBand(51)).toBe('Moderate'));
  it('classifies AQI 100 as Moderate', () => expect(classifyAqiBand(100)).toBe('Moderate'));
  it('classifies AQI 101 as Sensitive', () => expect(classifyAqiBand(101)).toBe('Sensitive'));
  it('classifies AQI 150 as Sensitive', () => expect(classifyAqiBand(150)).toBe('Sensitive'));
  it('classifies AQI 151 as Unhealthy', () => expect(classifyAqiBand(151)).toBe('Unhealthy'));
  it('classifies AQI 200 as Unhealthy', () => expect(classifyAqiBand(200)).toBe('Unhealthy'));
  it('classifies AQI 201 as VeryUnhealthy', () =>
    expect(classifyAqiBand(201)).toBe('VeryUnhealthy'));
  it('classifies AQI 300 as VeryUnhealthy', () =>
    expect(classifyAqiBand(300)).toBe('VeryUnhealthy'));
  it('classifies AQI 301 as Hazardous', () => expect(classifyAqiBand(301)).toBe('Hazardous'));
  it('classifies AQI 500 as Hazardous', () => expect(classifyAqiBand(500)).toBe('Hazardous'));
  it('classifies AQI 999 as Hazardous (beyond scale)', () =>
    expect(classifyAqiBand(999)).toBe('Hazardous'));
});

describe('buildAqiData', () => {
  it('builds a full AqiData object with correct band and colours', () => {
    const data = buildAqiData(180, 85, 120, '2024-11-15T06:00');
    expect(data.band).toBe('Unhealthy');
    expect(data.colour).toBe('#EF4444');
    expect(data.textColour).toBe('#FFFFFF');
    expect(data.aqi).toBe(180);
    expect(data.pm2_5).toBe(85);
    expect(data.fetchedAt).toBe('2024-11-15T06:00');
  });

  it('assigns black text on Good (green) background', () => {
    const data = buildAqiData(30, 10, 20, '2024-01-01');
    expect(data.band).toBe('Good');
    expect(data.textColour).toBe('#000000');
  });
});

// ─── Exposure Reduction ───────────────────────────────────────────────────────

describe('calcExposureReduction', () => {
  it('returns 5% for Good + adultsOnly', () => {
    expect(calcExposureReduction('Good', 'adultsOnly')).toBe(5);
  });
  it('returns 20% for Moderate + adultsOnly', () => {
    expect(calcExposureReduction('Moderate', 'adultsOnly')).toBe(20);
  });
  it('adds 5-point bonus for kidsUnder5 on Unhealthy', () => {
    expect(calcExposureReduction('Unhealthy', 'kidsUnder5')).toBe(55);
  });
  it('adds 5-point bonus for elders', () => {
    expect(calcExposureReduction('Sensitive', 'elders')).toBe(40);
  });
  it('adds 5-point bonus for breathingIssues', () => {
    expect(calcExposureReduction('VeryUnhealthy', 'breathingIssues')).toBe(70);
  });
  it('caps at 80% even for extreme AQI + vulnerable household', () => {
    // Hazardous base 75 + 5 bonus = 80 — at the cap
    expect(calcExposureReduction('Hazardous', 'kidsUnder5')).toBe(80);
  });
  it('returns non-negative values', () => {
    const result = calcExposureReduction('Good', 'adultsOnly');
    expect(result).toBeGreaterThanOrEqual(0);
  });
});

// ─── CO2 Savings ──────────────────────────────────────────────────────────────

describe('calcCo2Saved', () => {
  it('returns 1500 g for car commuter', () => {
    expect(calcCo2Saved('car')).toBe(1500);
  });
  it('returns 800 g for two-wheeler commuter', () => {
    expect(calcCo2Saved('twoWheeler')).toBe(800);
  });
  it('returns 0 for metro/bus commuter (already green)', () => {
    expect(calcCo2Saved('metroBus')).toBe(0);
  });
  it('returns 0 for walk commuter', () => {
    expect(calcCo2Saved('walk')).toBe(0);
  });
});

// ─── Timing Windows ───────────────────────────────────────────────────────────

describe('getTimingWindows', () => {
  it('returns relaxed windows for Good band', () => {
    const { bestOutdoorWindow, worstOutdoorWindow } = getTimingWindows('Good');
    expect(bestOutdoorWindow).toBe('07:00–19:00');
    expect(worstOutdoorWindow).toContain('None');
  });
  it('returns restricted windows for Hazardous band', () => {
    const { bestOutdoorWindow, worstOutdoorWindow } = getTimingWindows('Hazardous');
    expect(bestOutdoorWindow).toBe('06:00–08:00');
    expect(worstOutdoorWindow).toBe('08:00–21:00');
  });
  it('returns restricted windows for Unhealthy band', () => {
    const { bestOutdoorWindow } = getTimingWindows('Unhealthy');
    expect(bestOutdoorWindow).toBe('06:00–08:00');
  });
});

// ─── Helper: build a full set of test preferences ────────────────────────────

function makePrefs(overrides: Partial<UserPreferences> = {}): UserPreferences {
  return {
    city: 'Delhi',
    latitude: 28.6,
    longitude: 77.2,
    household: 'adultsOnly',
    commute: 'car',
    cookingFuel: 'lpg',
    savedAt: '2024-11-15T00:00:00Z',
    ...overrides,
  };
}

function makeAqiData(aqi: number): AqiData {
  return buildAqiData(aqi, aqi * 0.5, aqi * 0.7, '2024-11-15T06:00');
}

// ─── Time Slots ───────────────────────────────────────────────────────────────

describe('buildTimeSlots', () => {
  it('returns exactly 3 slots', () => {
    const slots = buildTimeSlots('Hazardous', makePrefs(), 75);
    expect(slots).toHaveLength(3);
  });

  it('assigns Morning / Noon / Evening labels', () => {
    const slots = buildTimeSlots('Good', makePrefs(), 5);
    expect(slots[0].time).toBe('Morning');
    expect(slots[1].time).toBe('Noon');
    expect(slots[2].time).toBe('Evening');
  });

  it('includes impact string in each slot', () => {
    const slots = buildTimeSlots('Unhealthy', makePrefs(), 50);
    slots.forEach(slot => {
      expect(slot.impact).toBeTruthy();
    });
  });

  it('includes commute note for car commuter on Unhealthy day', () => {
    const slots = buildTimeSlots('Unhealthy', makePrefs({ commute: 'car' }), 50);
    // Morning slot should mention switching transport
    expect(slots[0].action.toLowerCase()).toContain('metro');
  });
});

// ─── Indoor Tips ──────────────────────────────────────────────────────────────

describe('buildIndoorTips', () => {
  it('returns exactly 3 tips', () => {
    const tips = buildIndoorTips('Hazardous', makePrefs());
    expect(tips).toHaveLength(3);
  });

  it('every tip has a non-empty impact field', () => {
    const tips = buildIndoorTips('Moderate', makePrefs({ cookingFuel: 'woodCoal' }));
    tips.forEach(tip => {
      expect(tip.impact).toBeTruthy();
      expect(tip.tip).toBeTruthy();
    });
  });

  it('mentions wood cooking switch for woodCoal users', () => {
    const tips = buildIndoorTips('Unhealthy', makePrefs({ cookingFuel: 'woodCoal' }));
    const allText = tips.map(t => t.tip).join(' ');
    expect(allText.toLowerCase()).toMatch(/wood|coal|induction/);
  });
});

// ─── Swaps ───────────────────────────────────────────────────────────────────

describe('buildSwaps', () => {
  it('returns exactly 3 swaps', () => {
    const swaps = buildSwaps('VeryUnhealthy', makePrefs());
    expect(swaps).toHaveLength(3);
  });

  it('every swap has from, to, and impact', () => {
    const swaps = buildSwaps('Good', makePrefs({ commute: 'twoWheeler' }));
    swaps.forEach(swap => {
      expect(swap.from).toBeTruthy();
      expect(swap.to).toBeTruthy();
      expect(swap.impact).toBeTruthy();
    });
  });

  it('recommends metro for car commuter', () => {
    const swaps = buildSwaps('Unhealthy', makePrefs({ commute: 'car' }));
    const commuteSwap = swaps[0];
    expect(commuteSwap.to.toLowerCase()).toMatch(/metro|bus/);
  });
});

// ─── Family Note ─────────────────────────────────────────────────────────────

describe('buildFamilyNote', () => {
  it('mentions children for kidsUnder5 on Hazardous day', () => {
    const note = buildFamilyNote('Hazardous', 'kidsUnder5');
    expect(note.toLowerCase()).toMatch(/child|indoor|purifier/);
  });

  it('mentions elders for elders household', () => {
    const note = buildFamilyNote('Sensitive', 'elders');
    expect(note.toLowerCase()).toMatch(/older|elder|adult/);
  });

  it('mentions inhaler for breathingIssues', () => {
    const note = buildFamilyNote('Sensitive', 'breathingIssues');
    expect(note.toLowerCase()).toMatch(/inhaler|asthma|medication/);
  });

  it('is reassuring for adultsOnly on Good day', () => {
    const note = buildFamilyNote('Good', 'adultsOnly');
    expect(note.toLowerCase()).toMatch(/healthy|good|fine|no special/);
  });
});

// ─── computePlan integration ──────────────────────────────────────────────────

describe('computePlan', () => {
  it('returns a full RulesOutput for Good AQI + adultsOnly', () => {
    const plan = computePlan(makeAqiData(30), makePrefs());
    expect(plan.slots).toHaveLength(3);
    expect(plan.indoor).toHaveLength(3);
    expect(plan.swaps).toHaveLength(3);
    expect(plan.verdict).toContain('Delhi');
    expect(plan.exposureReduction).toBeGreaterThan(0);
    expect(plan.bestOutdoorWindow).toBeTruthy();
  });

  it('returns a full plan for Hazardous AQI + kidsUnder5', () => {
    const plan = computePlan(makeAqiData(320), makePrefs({ household: 'kidsUnder5' }));
    expect(plan.exposureReduction).toBeGreaterThanOrEqual(75);
    expect(plan.verdict.toLowerCase()).toContain('hazardous');
  });

  it('calculates CO2 saved correctly for car commuter', () => {
    const plan = computePlan(makeAqiData(180), makePrefs({ commute: 'car' }));
    expect(plan.co2SavedGrams).toBe(1500);
  });

  it('shows 0 CO2 saved for walk commuter', () => {
    const plan = computePlan(makeAqiData(180), makePrefs({ commute: 'walk' }));
    expect(plan.co2SavedGrams).toBe(0);
  });

  it('never returns undefined values in plan', () => {
    const plan = computePlan(
      makeAqiData(75),
      makePrefs({ commute: 'metroBus', cookingFuel: 'induction' })
    );
    expect(plan.verdict).toBeTruthy();
    expect(plan.familyNote).toBeTruthy();
    plan.slots.forEach(s => {
      expect(s.action).toBeTruthy();
      expect(s.why).toBeTruthy();
      expect(s.impact).toBeTruthy();
    });
  });
});
