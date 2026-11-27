/**
 * src/features/onboarding/__tests__/OnboardingScreen.test.tsx
 * Component tests for the onboarding flow.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OnboardingScreen } from '../OnboardingScreen';

// Mock the aqiService to avoid real network calls
vi.mock('../../aqi/aqiService', () => ({
  searchCities: vi.fn().mockResolvedValue([
    {
      id: 1,
      name: 'Delhi',
      latitude: 28.6,
      longitude: 77.2,
      country: 'India',
      country_code: 'IN',
      admin1: 'Delhi',
    },
  ]),
  getUserLocation: vi.fn().mockResolvedValue({ latitude: 28.6, longitude: 77.2 }),
}));

describe('OnboardingScreen', () => {
  const onComplete = vi.fn();

  beforeEach(() => {
    onComplete.mockClear();
    localStorage.clear();
  });

  it('renders the city search step initially', () => {
    render(<OnboardingScreen onComplete={onComplete} />);
    expect(screen.getByRole('heading', { name: /your city/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('shows city autocomplete results after typing', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    vi.useFakeTimers({ shouldAdvanceTime: true });

    render(<OnboardingScreen onComplete={onComplete} />);
    const input = screen.getByRole('searchbox');

    await user.type(input, 'Del');
    await waitFor(
      () => {
        expect(screen.queryByRole('listbox')).toBeInTheDocument();
      },
      { timeout: 2000 }
    );

    vi.useRealTimers();
  });

  it('progress bar advances from step 1 to step 2', async () => {
    render(<OnboardingScreen onComplete={onComplete} />);

    // Select a city by directly setting it via fireEvent
    // We need to get the geolocation button to bypass city search
    const geoBtn = screen.getByRole('button', { name: /use my.*location/i });
    fireEvent.click(geoBtn);

    await waitFor(() => {
      const continueBtn = screen.getByRole('button', { name: /continue/i });
      expect(continueBtn).not.toBeDisabled();
    });
  });

  it('shows the household step after selecting a city and clicking Continue', async () => {
    render(<OnboardingScreen onComplete={onComplete} />);

    const geoBtn = screen.getByRole('button', { name: /use my.*location/i });
    fireEvent.click(geoBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /continue/i })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /your household/i })).toBeInTheDocument();
    });
  });

  it('navigate through all steps and calls onComplete', async () => {
    render(<OnboardingScreen onComplete={onComplete} />);

    // Step 1: City
    const geoBtn = screen.getByRole('button', { name: /use my.*location/i });
    fireEvent.click(geoBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /continue/i })).not.toBeDisabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 2: Household
    await waitFor(() => screen.getByRole('heading', { name: /household/i }));
    const adultsRadio = screen.getByDisplayValue('adultsOnly');
    fireEvent.click(adultsRadio);
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 3: Commute
    await waitFor(() => screen.getByRole('heading', { name: /commute/i }));
    const metroRadio = screen.getByDisplayValue('metroBus');
    fireEvent.click(metroRadio);
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    // Step 4: Fuel
    await waitFor(() => screen.getByRole('heading', { name: /fuel/i }));
    const inductionRadio = screen.getByDisplayValue('induction');
    fireEvent.click(inductionRadio);
    fireEvent.click(screen.getByRole('button', { name: /build my report/i }));

    expect(onComplete).toHaveBeenCalledOnce();
    const prefs = onComplete.mock.calls[0][0];
    expect(prefs.household).toBe('adultsOnly');
    expect(prefs.commute).toBe('metroBus');
    expect(prefs.cookingFuel).toBe('induction');
  });

  it('Continue button is disabled until a city is selected', () => {
    render(<OnboardingScreen onComplete={onComplete} />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).toBeDisabled();
  });

  it('renders progress bar with correct aria attributes', () => {
    render(<OnboardingScreen onComplete={onComplete} />);
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '1');
    expect(progressBar).toHaveAttribute('aria-valuemax', '4');
  });

  it('has accessible search input with label', () => {
    render(<OnboardingScreen onComplete={onComplete} />);
    const input = screen.getByLabelText(/search for your city/i);
    expect(input).toBeInTheDocument();
  });
});
