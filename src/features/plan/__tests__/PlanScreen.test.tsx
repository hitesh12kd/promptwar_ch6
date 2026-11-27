/**
 * src/features/plan/__tests__/PlanScreen.test.tsx
 * Component tests for the Plan detail screen.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PlanScreen } from '../PlanScreen';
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

describe('PlanScreen', () => {
  const onBack = vi.fn();

  beforeEach(() => {
    onBack.mockClear();
    localStorage.clear();
  });

  it('switches time-slot tabs and displays dark protection info table', () => {
    const aqiData = buildAqiData(250, 140, 180, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(<PlanScreen prefs={samplePrefs} aqiData={aqiData} plan={plan} onBack={onBack} />);

    // Morning tab selected initially
    const morningTab = screen.getByRole('tab', { name: /morning/i });
    expect(morningTab).toHaveAttribute('aria-selected', 'true');

    // Dark info table rows present
    expect(screen.getByText('Best window')).toBeInTheDocument();
    expect(screen.getByText('Mask')).toBeInTheDocument();
    expect(screen.getByText('Purifier')).toBeInTheDocument();
    expect(screen.getByText('Windows')).toBeInTheDocument();
    expect(screen.getByText('Impact')).toBeInTheDocument();

    // Switch to Noon tab
    const noonTab = screen.getByRole('tab', { name: /noon/i });
    fireEvent.click(noonTab);
    expect(noonTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Noon · 12:00–14:00/i)).toBeInTheDocument();
  });

  it('persists routine when clicking Add to my routine', () => {
    const aqiData = buildAqiData(250, 140, 180, '2026-11-27T17:30');
    const plan = computePlan(aqiData, samplePrefs);

    render(<PlanScreen prefs={samplePrefs} aqiData={aqiData} plan={plan} onBack={onBack} />);

    const cta = screen.getByRole('button', { name: /add to my routine/i });
    fireEvent.click(cta);
    expect(screen.getByRole('button', { name: /added to my routine/i })).toBeInTheDocument();
  });
});
