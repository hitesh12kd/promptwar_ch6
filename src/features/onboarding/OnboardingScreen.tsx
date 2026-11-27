/**
 * src/features/onboarding/OnboardingScreen.tsx
 * First-run flow: city search/geolocation + household + commute + cooking fuel.
 * Sanitises all user input before use. Geolocation only on explicit button click.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { searchCities, getUserLocation } from '../aqi/aqiService';
import { sanitiseUserInput, looksLikeInjection } from '../../lib/validate';
import { savePreferences } from '../../lib/storage';
import { SEARCH_DEBOUNCE_MS, CITY_INPUT_MAX_LEN } from '../../lib/constants';
import { PillButton } from '../../components/PillButton';
import { SearchIcon, LocationIcon } from '../../components/icons';
import type {
  UserPreferences,
  HouseholdMember,
  CommuteType,
  CookingFuel,
  OpenMeteoGeoResult,
} from '../../types';

interface OnboardingScreenProps {
  onComplete: (prefs: UserPreferences) => void;
}

type Step = 'city' | 'household' | 'commute' | 'fuel';

/** Step indicators (accessible progress). */
const STEPS: Step[] = ['city', 'household', 'commute', 'fuel'];

/** Household options with display labels. */
const HOUSEHOLD_OPTIONS: Array<{ value: HouseholdMember; label: string; desc: string }> = [
  { value: 'kidsUnder5', label: 'Children under 5', desc: 'Extra-sensitive advice for young ones' },
  { value: 'elders', label: 'Elderly members', desc: 'Age-appropriate precautions' },
  { value: 'breathingIssues', label: 'Breathing conditions', desc: 'Asthma, COPD or similar' },
  { value: 'adultsOnly', label: 'Adults only', desc: 'Standard advice for healthy adults' },
];

/** Commute options. */
const COMMUTE_OPTIONS: Array<{ value: CommuteType; label: string; desc: string }> = [
  { value: 'car', label: 'Car', desc: 'Private vehicle' },
  { value: 'twoWheeler', label: 'Two-wheeler', desc: 'Bike or scooter' },
  { value: 'metroBus', label: 'Metro / Bus', desc: 'Public transit' },
  { value: 'walk', label: 'Walk', desc: 'On foot or cycle' },
];

/** Cooking fuel options. */
const FUEL_OPTIONS: Array<{ value: CookingFuel; label: string; desc: string }> = [
  { value: 'lpg', label: 'LPG / Gas', desc: 'Piped or cylinder gas' },
  { value: 'induction', label: 'Induction', desc: 'Electric induction cooktop' },
  { value: 'woodCoal', label: 'Wood / Coal', desc: 'Chulha, firewood, or coal' },
];

/**
 * Full onboarding flow. Renders step-by-step and saves preferences on completion.
 */
export function OnboardingScreen({ onComplete }: OnboardingScreenProps): JSX.Element {
  const [step, setStep] = useState<Step>('city');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<OpenMeteoGeoResult[]>([]);
  const [selectedCity, setSelectedCity] = useState<OpenMeteoGeoResult | null>(null);
  const [household, setHousehold] = useState<HouseholdMember | null>(null);
  const [commute, setCommute] = useState<CommuteType | null>(null);
  const [cookingFuel, setCookingFuel] = useState<CookingFuel | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Focus search input when city step mounts
  useEffect(() => {
    if (step === 'city') searchInputRef.current?.focus();
  }, [step]);

  const handleCityInput = useCallback((raw: string) => {
    const clean = sanitiseUserInput(raw, CITY_INPUT_MAX_LEN);
    setCityQuery(clean);
    setSearchError(null);

    // Check for injection attempts (log-only; we don't show an error to avoid false positives)
    if (looksLikeInjection(clean)) {
      console.warn('Potential injection in city input, ignoring');
      setCityResults([]);
      return;
    }

    if (clean.length < 2) {
      setCityResults([]);
      return;
    }

    // Debounce search
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();

    debounceRef.current = setTimeout(() => {
      abortRef.current = new AbortController();
      searchCities(clean, abortRef.current.signal)
        .then(results => setCityResults(results))
        .catch(err => {
          if (err instanceof Error && err.name !== 'AbortError') {
            setSearchError('City search failed. Try again.');
          }
        });
    }, SEARCH_DEBOUNCE_MS);
  }, []);

  const handleSelectCity = useCallback((result: OpenMeteoGeoResult) => {
    setSelectedCity(result);
    setCityQuery(result.name + (result.admin1 ? `, ${result.admin1}` : '') + `, ${result.country}`);
    setCityResults([]);
  }, []);

  const handleGeolocation = useCallback(async () => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const coords = await getUserLocation();
      // Use a placeholder city name for geolocation case
      const geoCity = `My Location (${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)})`;
      setSelectedCity({
        id: 0,
        name: 'My Location',
        latitude: coords.latitude,
        longitude: coords.longitude,
        country: '',
        country_code: '',
      });
      setCityQuery(geoCity);
      setCityResults([]);
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Could not get location.');
    } finally {
      setIsLocating(false);
    }
  }, []);

  const handleFinish = useCallback(() => {
    if (!selectedCity || !household || !commute || !cookingFuel) return;

    const displayCity =
      selectedCity.name +
      (selectedCity.admin1 ? `, ${selectedCity.admin1}` : '') +
      (selectedCity.country ? `, ${selectedCity.country}` : '');

    const prefs: UserPreferences = {
      city: displayCity,
      latitude: selectedCity.latitude,
      longitude: selectedCity.longitude,
      household,
      commute,
      cookingFuel,
      savedAt: new Date().toISOString(),
    };

    savePreferences(prefs);
    onComplete(prefs);
  }, [selectedCity, household, commute, cookingFuel, onComplete]);

  const stepIndex = STEPS.indexOf(step);

  return (
    <main className="flex min-h-screen flex-col bg-white" id="main-content">
      {/* Progress bar */}
      <div
        role="progressbar"
        aria-valuenow={stepIndex + 1}
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-label={`Step ${stepIndex + 1} of ${STEPS.length}`}
        className="h-1 bg-gray-100"
      >
        <div
          className="h-full bg-black transition-all duration-300"
          style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="flex flex-1 flex-col px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Air Report</h1>
          <p className="mt-1 text-sm text-gray-500">Set up your daily guide — takes 60 seconds</p>
        </div>

        {/* Live region for step changes */}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          Step {stepIndex + 1}: {step}
        </div>

        {/* City Step */}
        {step === 'city' && (
          <section aria-labelledby="city-heading" className="flex flex-1 flex-col gap-6">
            <div>
              <h2 id="city-heading" className="text-xl font-semibold">
                Your city
              </h2>
              <p className="mt-1 text-sm text-gray-500">AQI data is location-specific</p>
            </div>

            {/* Search input */}
            <div className="relative">
              <label htmlFor="city-search" className="sr-only">
                Search for your city
              </label>
              <div className="relative">
                <SearchIcon className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  ref={searchInputRef}
                  id="city-search"
                  type="search"
                  autoComplete="off"
                  placeholder="Search city…"
                  value={cityQuery}
                  maxLength={CITY_INPUT_MAX_LEN}
                  onChange={e => handleCityInput(e.target.value)}
                  className="w-full rounded-2xl border border-gray-200 py-3 pl-11 pr-4 text-base focus:border-black focus:outline-none focus:ring-2 focus:ring-black"
                  aria-label="Search for your city"
                  aria-autocomplete="list"
                  aria-controls="city-results"
                  aria-expanded={cityResults.length > 0}
                />
              </div>

              {/* Autocomplete results */}
              {cityResults.length > 0 && (
                <ul
                  id="city-results"
                  role="listbox"
                  aria-label="City suggestions"
                  className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-lg"
                >
                  {cityResults.map(result => (
                    <li
                      key={result.id}
                      role="option"
                      aria-selected={selectedCity?.id === result.id}
                    >
                      <button
                        type="button"
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                        onClick={() => handleSelectCity(result)}
                      >
                        <span className="font-medium">{result.name}</span>
                        {result.admin1 && <span className="text-gray-500">, {result.admin1}</span>}
                        <span className="text-gray-400">, {result.country}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {searchError && (
                <p role="alert" className="mt-2 text-sm text-red-600">
                  {searchError}
                </p>
              )}
            </div>

            {/* Geolocation button */}
            <button
              type="button"
              onClick={handleGeolocation}
              disabled={isLocating}
              className="flex min-h-[44px] items-center gap-3 rounded-2xl border border-gray-200 px-4 py-3 text-sm font-medium hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-black disabled:opacity-50"
              aria-label="Use my current location"
            >
              <LocationIcon />
              {isLocating ? 'Getting location…' : 'Use my location'}
            </button>
            {locationError && (
              <p role="alert" className="text-sm text-red-600">
                {locationError}
              </p>
            )}

            <div className="mt-auto">
              <PillButton
                onClick={() => setStep('household')}
                disabled={!selectedCity}
                aria-label="Continue to household step"
              >
                Continue
              </PillButton>
            </div>
          </section>
        )}

        {/* Household Step */}
        {step === 'household' && (
          <section aria-labelledby="household-heading" className="flex flex-1 flex-col gap-6">
            <div>
              <h2 id="household-heading" className="text-xl font-semibold">
                Your household
              </h2>
              <p className="mt-1 text-sm text-gray-500">Tailors advice to who needs it most</p>
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Household type</legend>
              {HOUSEHOLD_OPTIONS.map(opt => (
                <label
                  key={opt.value}
                  className={`flex min-h-[56px] cursor-pointer items-center gap-4 rounded-2xl border px-4 py-3 transition-colors ${
                    household === opt.value
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="household"
                    value={opt.value}
                    checked={household === opt.value}
                    onChange={() => setHousehold(opt.value)}
                    className="sr-only"
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{opt.label}</span>
                    <span
                      className={`text-xs ${household === opt.value ? 'text-gray-300' : 'text-gray-500'}`}
                    >
                      {opt.desc}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-auto flex gap-3">
              <PillButton
                variant="outline"
                onClick={() => setStep('city')}
                fullWidth={false}
                className="flex-1"
              >
                Back
              </PillButton>
              <PillButton
                onClick={() => setStep('commute')}
                disabled={!household}
                className="flex-[2]"
              >
                Continue
              </PillButton>
            </div>
          </section>
        )}

        {/* Commute Step */}
        {step === 'commute' && (
          <section aria-labelledby="commute-heading" className="flex flex-1 flex-col gap-6">
            <div>
              <h2 id="commute-heading" className="text-xl font-semibold">
                How you commute
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Used to calculate CO2 savings and exposure
              </p>
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Commute type</legend>
              {COMMUTE_OPTIONS.map(opt => (
                <label
                  key={opt.value}
                  className={`flex min-h-[56px] cursor-pointer items-center gap-4 rounded-2xl border px-4 py-3 transition-colors ${
                    commute === opt.value
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="commute"
                    value={opt.value}
                    checked={commute === opt.value}
                    onChange={() => setCommute(opt.value)}
                    className="sr-only"
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{opt.label}</span>
                    <span
                      className={`text-xs ${commute === opt.value ? 'text-gray-300' : 'text-gray-500'}`}
                    >
                      {opt.desc}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-auto flex gap-3">
              <PillButton
                variant="outline"
                onClick={() => setStep('household')}
                fullWidth={false}
                className="flex-1"
              >
                Back
              </PillButton>
              <PillButton onClick={() => setStep('fuel')} disabled={!commute} className="flex-[2]">
                Continue
              </PillButton>
            </div>
          </section>
        )}

        {/* Fuel Step */}
        {step === 'fuel' && (
          <section aria-labelledby="fuel-heading" className="flex flex-1 flex-col gap-6">
            <div>
              <h2 id="fuel-heading" className="text-xl font-semibold">
                Cooking fuel
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Affects indoor air quality recommendations
              </p>
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Cooking fuel type</legend>
              {FUEL_OPTIONS.map(opt => (
                <label
                  key={opt.value}
                  className={`flex min-h-[56px] cursor-pointer items-center gap-4 rounded-2xl border px-4 py-3 transition-colors ${
                    cookingFuel === opt.value
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="cookingFuel"
                    value={opt.value}
                    checked={cookingFuel === opt.value}
                    onChange={() => setCookingFuel(opt.value)}
                    className="sr-only"
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{opt.label}</span>
                    <span
                      className={`text-xs ${cookingFuel === opt.value ? 'text-gray-300' : 'text-gray-500'}`}
                    >
                      {opt.desc}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-auto flex gap-3">
              <PillButton
                variant="outline"
                onClick={() => setStep('commute')}
                fullWidth={false}
                className="flex-1"
              >
                Back
              </PillButton>
              <PillButton onClick={handleFinish} disabled={!cookingFuel} className="flex-[2]">
                Build my report
              </PillButton>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
