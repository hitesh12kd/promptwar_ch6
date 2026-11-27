/**
 * src/App.tsx
 * Root application component. Manages screen routing and global state.
 * Lazy-loads the Report and Plan screens to keep the initial bundle small.
 */

import { useState, useEffect, Suspense, lazy } from 'react';
import { loadPreferences, clearPreferences } from './lib/storage';
import { useAqi } from './hooks/useAqi';
import { usePlan } from './hooks/usePlan';
import { OnboardingScreen } from './features/onboarding/OnboardingScreen';
import { HomeScreen } from './features/home/HomeScreen';
import { LoadingSpinner } from './components/LoadingSpinner';
import type { UserPreferences, Screen } from './types';

// Lazy load heavy screens
const ReportScreen = lazy(() =>
  import('./features/report/ReportScreen').then(m => ({ default: m.ReportScreen }))
);
const PlanScreen = lazy(() =>
  import('./features/plan/PlanScreen').then(m => ({ default: m.PlanScreen }))
);

/** Root App — handles screen state and data flow. */
export function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('onboarding');
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);

  // Load saved preferences on mount
  useEffect(() => {
    const saved = loadPreferences();
    if (saved) {
      setPrefs(saved);
      setScreen('home');
    }
  }, []);

  const { aqiData, isStale, isLoading: isLoadingAqi, error } = useAqi(prefs);
  const { plan, isLoadingAi } = usePlan(aqiData, prefs);

  const handleOnboardingComplete = (newPrefs: UserPreferences): void => {
    setPrefs(newPrefs);
    setScreen('home');
  };

  const handleChangeCity = (): void => {
    clearPreferences();
    setPrefs(null);
    setScreen('onboarding');
  };

  if (screen === 'onboarding' || !prefs) {
    return <OnboardingScreen onComplete={handleOnboardingComplete} />;
  }

  if (screen === 'home') {
    return (
      <HomeScreen
        prefs={prefs}
        aqiData={aqiData}
        plan={plan}
        isStale={isStale}
        isLoadingAqi={isLoadingAqi}
        isLoadingAi={isLoadingAi}
        error={error}
        onViewReport={() => setScreen('report')}
        onViewPlan={() => setScreen('plan')}
        onChangeCity={handleChangeCity}
      />
    );
  }

  if (screen === 'report' && aqiData && plan) {
    return (
      <Suspense fallback={<LoadingSpinner label="Loading report…" />}>
        <ReportScreen
          prefs={prefs}
          aqiData={aqiData}
          plan={plan}
          isStale={isStale}
          isLoadingAi={isLoadingAi}
          onStartPlan={() => setScreen('plan')}
          onBack={() => setScreen('home')}
        />
      </Suspense>
    );
  }

  if (screen === 'plan' && aqiData && plan) {
    return (
      <Suspense fallback={<LoadingSpinner label="Loading plan…" />}>
        <PlanScreen prefs={prefs} aqiData={aqiData} plan={plan} onBack={() => setScreen('home')} />
      </Suspense>
    );
  }

  // Fallback: waiting for AQI data
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white">
      <LoadingSpinner label="Building your report…" />
      {error && (
        <div role="alert" className="mt-4 rounded-2xl bg-red-50 px-6 py-4 text-center">
          <p className="text-sm font-medium text-red-700">Could not load air quality data</p>
          <p className="mt-1 text-xs text-red-600">{error}</p>
          <button
            type="button"
            onClick={handleChangeCity}
            className="mt-3 text-xs font-semibold text-red-700 underline"
          >
            Change city
          </button>
        </div>
      )}
    </div>
  );
}
