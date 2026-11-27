/**
 * src/features/report/ReportScreen.tsx
 * Report screen: full-bleed smog-haze gradient on top, big AQI tile and title,
 * white rounded sheet with "-X% exposure", 3 stat boxes, "About today" text,
 * black pill CTA "Start today's plan".
 */

import type { AqiData, UserPreferences, RulesOutput } from '../../types';
import { AQI_BAND_LABELS, DISCLAIMER } from '../../lib/constants';
import { AqiBadge } from '../../components/AqiBadge';
import { PillButton } from '../../components/PillButton';
import { ShareIcon } from '../../components/icons';
import { useShare } from '../../hooks/useShare';

interface ReportScreenProps {
  prefs: UserPreferences;
  aqiData: AqiData;
  plan: RulesOutput;
  isStale?: boolean;
  isLoadingAi: boolean;
  onStartPlan: () => void;
  onBack: () => void;
}

/**
 * Report screen with full-bleed smog-haze hero gradient and white stats sheet.
 */
export function ReportScreen({
  prefs,
  aqiData,
  plan,
  isStale = false,
  isLoadingAi,
  onStartPlan,
  onBack,
}: ReportScreenProps): JSX.Element {
  const cityDisplay = prefs.city.split(',')[0];
  const { share, copied } = useShare(aqiData, plan, prefs.city);

  const lastUpdatedTime = new Date(aqiData.fetchedAt).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Smog-haze gradient that guarantees 4.5:1 contrast with white hero text via deep bottom fade
  const gradientStyle = {
    background: `radial-gradient(circle at 80% 20%, ${aqiData.colour} 0%, ${aqiData.colour}cc 45%, #111827 100%)`,
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-gray-900">
      {/* Top action bar */}
      <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-6 pt-10">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span aria-hidden="true" className="text-lg">
            ←
          </span>
        </button>
        <button
          type="button"
          onClick={share}
          aria-label={copied ? 'Copied to clipboard' : 'Share this report'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ShareIcon />
        </button>
        {copied && (
          <span role="status" aria-live="polite" className="sr-only">
            Report copied to clipboard
          </span>
        )}
      </div>

      {/* Full-bleed smog-haze hero */}
      <header style={gradientStyle} className="relative px-6 pt-28 pb-12">
        <div className="flex items-end justify-between gap-4 rounded-3xl bg-black/35 p-5 backdrop-blur-sm">
          <div>
            <p className="text-xs font-medium text-white/90">
              {cityDisplay} ·{' '}
              {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
            </p>
            <h1 className="mt-1 text-4xl font-bold text-white">AQI {aqiData.aqi}</h1>
            <p className="mt-1 text-lg font-semibold text-white">{AQI_BAND_LABELS[aqiData.band]}</p>
            {isStale && (
              <p className="mt-1 text-xs font-medium text-amber-200">
                Offline · last updated {lastUpdatedTime}
              </p>
            )}
          </div>
          <AqiBadge aqiData={aqiData} size="lg" />
        </div>
      </header>

      {/* White rounded sheet */}
      <main
        id="main-content"
        aria-live="polite"
        aria-atomic="true"
        className="flex-1 rounded-t-[32px] bg-white px-6 py-8"
      >
        {/* "-X% exposure" pill — uses solid AQI colour + verified textColour for 4.5:1 contrast */}
        <div className="mb-6 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 p-1 pr-4">
            <span
              className="rounded-full px-3 py-1 text-sm font-bold"
              style={{ backgroundColor: aqiData.colour, color: aqiData.textColour }}
            >
              -{plan.exposureReduction}% exposure
            </span>
            <span className="text-xs font-medium text-gray-700">with this plan</span>
          </div>
        </div>

        {/* 3 stat boxes */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          <StatCard label="Best window" value={plan.bestOutdoorWindow} />
          <StatCard
            label="CO2 saved"
            value={plan.co2SavedGrams > 0 ? `${plan.co2SavedGrams}g` : '0g'}
          />
          <StatCard label="PM2.5" value={`${aqiData.pm2_5} µg/m³`} />
        </div>

        {/* About today text */}
        <section aria-label="About today" className="mb-6">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-600">
            About today
          </h2>
          <p className="text-sm leading-relaxed text-gray-800">{plan.verdict}</p>
          {isLoadingAi && <p className="mt-2 text-xs text-gray-600">Personalising your plan…</p>}
        </section>

        {/* Family note */}
        {plan.familyNote && (
          <section aria-label="Household note" className="mb-6 rounded-2xl bg-gray-100 p-4">
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-600">
              Your household
            </h2>
            <p className="text-sm leading-relaxed text-gray-800">{plan.familyNote}</p>
          </section>
        )}

        {/* Morning / Noon / Evening preview */}
        <section aria-label="Daily schedule preview" className="mb-6">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-600">
            Daily schedule
          </h2>
          <div className="flex flex-col gap-2">
            {plan.slots.map(slot => (
              <div key={slot.time} className="flex items-center gap-3">
                <div className="w-16 shrink-0 text-xs font-semibold text-gray-700">{slot.time}</div>
                <div className="h-px flex-1 bg-gray-200" />
                <div className="text-right text-xs font-medium text-gray-800">{slot.window}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <p className="mb-8 text-xs leading-relaxed text-gray-600">{DISCLAIMER}</p>

        {/* Black pill CTA */}
        <PillButton onClick={onStartPlan} aria-label="Start today's plan">
          Start today&apos;s plan
        </PillButton>
      </main>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-gray-100 p-3">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-600">
        {label}
      </span>
      <span className="text-xs font-bold text-gray-950">{value}</span>
    </div>
  );
}
