/**
 * src/features/report/__tests__/ReportScreen.test.tsx
 * Component tests for the Report screen.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ReportScreen } from '../ReportScreen';
import { buildAqiData, computePlan } from '../../../lib/rulesEngine';
import type { UserPreferences } from '../../../types';

const samplePrefs: UserPreferences = {
  city: 'Delhi, India',
  latitude: 28.65,
  longitude: 77.23,
  household: 'kidsUnder5',
  commute: 'car',
  cookingFuel: 'lpg',
  savedAt: '2026-11-27T06:00:00Z',
};

describe('ReportScreen', () => {
  const onStartPlan = vi.fn();
  const onBack = vi.fn();

  beforeEach(() => {
    onStartPlan.mockClear();
    onBack.mockClear();
  });

  it('renders live AQI, band label as text, exposure reduction, and CO2 saved', () => {
    const aqiData = buildAqiData(217, 119.7, 121.1, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(
      <ReportScreen
        prefs={samplePrefs}
        aqiData={aqiData}
        plan={plan}
        isLoadingAi={false}
        onStartPlan={onStartPlan}
        onBack={onBack}
      />
    );

    expect(screen.getByRole('heading', { name: /AQI 217/i })).toBeInTheDocument();
    expect(screen.getAllByText('Very Unhealthy').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(`-${plan.exposureReduction}% exposure`)).toBeInTheDocument();
    expect(screen.getByText(`${plan.co2SavedGrams}g`)).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });

  it('renders offline stale banner when isStale is true', () => {
    const aqiData = buildAqiData(180, 85, 120, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(
      <ReportScreen
        prefs={samplePrefs}
        aqiData={aqiData}
        plan={plan}
        isStale
        isLoadingAi={false}
        onStartPlan={onStartPlan}
        onBack={onBack}
      />
    );

    expect(screen.getByText(/offline · last updated/i)).toBeInTheDocument();
  });

  it("calls onStartPlan when clicking Start today's plan CTA", () => {
    const aqiData = buildAqiData(120, 45, 70, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(
      <ReportScreen
        prefs={samplePrefs}
        aqiData={aqiData}
        plan={plan}
        isLoadingAi={false}
        onStartPlan={onStartPlan}
        onBack={onBack}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /start today's plan/i }));
    expect(onStartPlan).toHaveBeenCalledOnce();
  });

  it('calls onBack when clicking Go back', () => {
    const aqiData = buildAqiData(45, 12, 20, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(
      <ReportScreen
        prefs={samplePrefs}
        aqiData={aqiData}
        plan={plan}
        isLoadingAi={false}
        onStartPlan={onStartPlan}
        onBack={onBack}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /go back/i }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
