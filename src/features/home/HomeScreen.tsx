/**
 * src/features/home/HomeScreen.tsx
 * Home screen: header with logo + title, 5 round category icons, city chips with AQI dot,
 * "For you" AQI-colour gradient tiles with big numbers, floating pill nav + separate search circle.
 */

import type { AqiData, UserPreferences, RulesOutput } from '../../types';
import { AQI_BAND_LABELS, DISCLAIMER } from '../../lib/constants';
import { AqiBadge } from '../../components/AqiBadge';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import {
  LogoIcon,
  RoutineIcon,
  IndoorIcon,
  CommuteIcon,
  KitchenIcon,
  KidsIcon,
  SearchIcon,
  ShareIcon,
} from '../../components/icons';
import { useShare } from '../../hooks/useShare';

interface HomeScreenProps {
  prefs: UserPreferences;
  aqiData: AqiData | null;
  plan: RulesOutput | null;
  isStale: boolean;
  isLoadingAqi: boolean;
  isLoadingAi: boolean;
  error: string | null;
  onViewReport: () => void;
  onViewPlan: () => void;
  onChangeCity: () => void;
}

/** Five round category icons matching the design spec. */
const CATEGORIES = [
  { icon: RoutineIcon, label: 'Routine' },
  { icon: IndoorIcon, label: 'Indoor' },
  { icon: CommuteIcon, label: 'Commute' },
  { icon: KitchenIcon, label: 'Kitchen' },
  { icon: KidsIcon, label: 'Kids' },
];

/**
 * Home screen component. Renders live AQI + summary cards.
 */
export function HomeScreen({
  prefs,
  aqiData,
  plan,
  isStale,
  isLoadingAqi,
  isLoadingAi,
  error,
  onViewReport,
  onViewPlan,
  onChangeCity,
}: HomeScreenProps): JSX.Element {
  const cityDisplay = prefs.city.split(',')[0];
  const { share, copied } = useShare(aqiData, plan, prefs.city);

  const lastUpdatedTime = aqiData
    ? new Date(aqiData.fetchedAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      {/* Skip link for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-lg focus:bg-black focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      {/* Header with logo + title */}
      <header className="flex items-center justify-between px-6 pt-10 pb-3">
        <div className="flex items-center gap-3">
          <LogoIcon className="h-9 w-9 text-black" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-gray-950">Air Report</h1>
            <p className="text-xs text-gray-600">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={share}
          disabled={!plan}
          aria-label={copied ? 'Copied to clipboard' : 'Share this report'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-900 shadow-sm hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black disabled:opacity-40"
        >
          <ShareIcon />
        </button>
        {copied && (
          <span role="status" aria-live="polite" className="sr-only">
            Report copied to clipboard
          </span>
        )}
      </header>

      <main id="main-content" className="flex flex-1 flex-col gap-5 px-6 pb-32">
        {/* Offline / stale banner */}
        {isStale && aqiData && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
          >
            Offline mode — showing last report (last updated {lastUpdatedTime})
          </div>
        )}

        {/* 5 round category icons */}
        <section aria-label="Categories" className="flex justify-between pt-1">
          {CATEGORIES.map(({ icon: Icon, label }) => (
            <button
              key={label}
              type="button"
              onClick={onViewPlan}
              aria-label={`Open ${label} plan`}
              className="flex min-h-[44px] flex-col items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-gray-800 shadow-sm transition-colors hover:bg-gray-100">
                <Icon className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium text-gray-700">{label}</span>
            </button>
          ))}
        </section>

        {/* City chips with AQI dot + band text */}
        <section aria-label="Selected city" className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onChangeCity}
            aria-label={`Current city: ${cityDisplay}${aqiData ? `, AQI ${aqiData.aqi} ${AQI_BAND_LABELS[aqiData.band]}` : ''}. Tap to change`}
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow-sm hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
              style={{ backgroundColor: aqiData ? aqiData.colour : '#9CA3AF' }}
              aria-hidden="true"
            />
            <span>{cityDisplay}</span>
            {aqiData && (
              <span className="text-xs font-medium text-gray-600">
                {aqiData.aqi} · {AQI_BAND_LABELS[aqiData.band]}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onChangeCity}
            className="inline-flex min-h-[44px] items-center rounded-full border border-dashed border-gray-300 bg-transparent px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
          >
            Switch city
          </button>
        </section>

        {/* AQI Hero Card */}
        <section aria-label="Air quality today" aria-live="polite" aria-atomic="true">
          {isLoadingAqi ? (
            <div className="rounded-3xl bg-white p-6 shadow-sm">
              <LoadingSpinner label="Loading air quality data…" />
            </div>
          ) : error ? (
            <div role="alert" className="rounded-3xl bg-red-50 p-6">
              <p className="font-medium text-red-800">Could not load AQI</p>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          ) : aqiData ? (
            <button
              type="button"
              onClick={onViewReport}
              className="w-full rounded-3xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
              aria-label={`View full report. AQI ${aqiData.aqi}, ${AQI_BAND_LABELS[aqiData.band]}`}
            >
              <div
                style={{
                  background: `linear-gradient(135deg, ${aqiData.colour}dd, ${aqiData.colour})`,
                }}
                className="relative overflow-hidden rounded-3xl p-6 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p
                      className="text-xs font-semibold uppercase tracking-wide"
                      style={{ color: aqiData.textColour }}
                    >
                      Live Air Quality
                    </p>
                    <p
                      className="mt-1 text-6xl font-bold leading-none"
                      style={{ color: aqiData.textColour }}
                    >
                      {aqiData.aqi}
                    </p>
                    <p className="mt-2 text-lg font-semibold" style={{ color: aqiData.textColour }}>
                      {AQI_BAND_LABELS[aqiData.band]}
                    </p>
                  </div>
                  <AqiBadge aqiData={aqiData} />
                </div>

                <p className="mt-4 text-xs font-medium" style={{ color: aqiData.textColour }}>
                  Last updated {lastUpdatedTime} · Tap for full report
                </p>
              </div>
            </button>
          ) : null}
        </section>

        {/* "For you" cards as AQI-colour gradient tiles (big number) */}
        {aqiData && plan && (
          <section aria-label="For you">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">
              For you
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onViewReport}
                style={{
                  background: `linear-gradient(145deg, ${aqiData.colour}, ${aqiData.colour}cc)`,
                  color: aqiData.textColour,
                }}
                className="flex min-h-[120px] flex-col justify-between rounded-3xl p-5 text-left shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
                aria-label={`Exposure reduction with plan: minus ${plan.exposureReduction} percent`}
              >
                <span className="text-xs font-semibold uppercase tracking-wide">Plan exposure</span>
                <div>
                  <span className="text-4xl font-bold leading-none">
                    -{plan.exposureReduction}%
                  </span>
                  <p className="mt-1 text-xs font-medium">vs unplanned day</p>
                </div>
              </button>

              <button
                type="button"
                onClick={onViewPlan}
                style={{
                  background: `linear-gradient(145deg, ${aqiData.colour}cc, ${aqiData.colour})`,
                  color: aqiData.textColour,
                }}
                className="flex min-h-[120px] flex-col justify-between rounded-3xl p-5 text-left shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
                aria-label={
                  plan.co2SavedGrams > 0
                    ? `CO2 saved per trip: ${plan.co2SavedGrams} grams`
                    : `PM2.5 particle level: ${aqiData.pm2_5} micrograms per cubic metre`
                }
              >
                <span className="text-xs font-semibold uppercase tracking-wide">
                  {plan.co2SavedGrams > 0 ? 'CO2 saved' : 'PM2.5 now'}
                </span>
                <div>
                  <span className="text-4xl font-bold leading-none">
                    {plan.co2SavedGrams > 0
                      ? `${plan.co2SavedGrams}g`
                      : `${Math.round(aqiData.pm2_5)}`}
                  </span>
                  <p className="mt-1 text-xs font-medium">
                    {plan.co2SavedGrams > 0 ? 'per 10 km swap' : 'µg/m³ fine dust'}
                  </p>
                </div>
              </button>
            </div>
          </section>
        )}

        {/* Verdict */}
        {plan && (
          <section aria-label="Today's summary" aria-live="polite">
            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
                About today
              </h2>
              <p className="text-sm leading-relaxed text-gray-800">{plan.verdict}</p>
              {isLoadingAi && <p className="mt-2 text-xs text-gray-600">Personalising wording…</p>}
            </div>
          </section>
        )}

        {/* Daily slots preview */}
        {plan && (
          <section aria-label="Today's routine slots">
            <div className="flex flex-col gap-2.5">
              {plan.slots.map(slot => (
                <button
                  key={slot.time}
                  type="button"
                  onClick={onViewPlan}
                  aria-label={`${slot.time} plan: ${slot.action}`}
                  className="flex min-h-[56px] w-full items-center gap-4 rounded-2xl bg-white p-4 text-left shadow-sm hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-800">
                    {slot.time.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-gray-600">
                      {slot.time} · {slot.window}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium text-gray-900">
                      {slot.action}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-green-800">
                    {slot.impact.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Disclaimer */}
        <p className="text-xs leading-relaxed text-gray-600">{DISCLAIMER}</p>
      </main>

      {/* Floating pill bottom nav + separate search circle */}
      <nav
        aria-label="Main navigation"
        className="pointer-events-none fixed bottom-5 left-0 right-0 z-20 flex items-center justify-center gap-3 px-6"
      >
        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-black p-1.5 shadow-xl">
          <button
            type="button"
            aria-current="page"
            className="min-h-[44px] rounded-full bg-white px-5 text-sm font-semibold text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Home
          </button>
          <button
            type="button"
            onClick={onViewReport}
            disabled={!aqiData}
            className="min-h-[44px] rounded-full px-5 text-sm font-medium text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
          >
            Report
          </button>
          <button
            type="button"
            onClick={onViewPlan}
            disabled={!plan}
            className="min-h-[44px] rounded-full px-5 text-sm font-medium text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
          >
            Plan
          </button>
        </div>

        <button
          type="button"
          onClick={onChangeCity}
          aria-label="Search or change city"
          className="pointer-events-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-black shadow-xl hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          <SearchIcon className="h-5 w-5" />
        </button>
      </nav>
    </div>
  );
}
