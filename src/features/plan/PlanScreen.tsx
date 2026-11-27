/**
 * src/features/plan/PlanScreen.tsx
 * Plan detail screen (dark #000): time-slot thumbnail strip with glowing selected slot,
 * white action card, dark info table (#1C1C1E: best window, mask, purifier, windows, impact),
 * left-bar tips, white pill CTA "Add to my routine".
 */

import { useState } from 'react';
import type { AqiData, RulesOutput, TimeSlot, UserPreferences } from '../../types';
import { AQI_BAND_LABELS, DISCLAIMER } from '../../lib/constants';
import { isRoutineSavedToday, saveRoutineForToday } from '../../lib/storage';
import { PillButton } from '../../components/PillButton';
import { ShareIcon } from '../../components/icons';
import { useShare } from '../../hooks/useShare';

interface PlanScreenProps {
  prefs: UserPreferences;
  aqiData: AqiData;
  plan: RulesOutput;
  onBack: () => void;
}

/**
 * Full daily plan view: slots, dark info table, indoor left-bar tips, sustainable swaps.
 */
export function PlanScreen({ prefs, aqiData, plan, onBack }: PlanScreenProps): JSX.Element {
  const [selectedSlotIndex, setSelectedSlotIndex] = useState(0);
  const [addedToRoutine, setAddedToRoutine] = useState<boolean>(() => isRoutineSavedToday());
  const { share, copied } = useShare(aqiData, plan, prefs.city);
  const selectedSlot: TimeSlot = plan.slots[selectedSlotIndex];

  const handleAddRoutine = (): void => {
    saveRoutineForToday();
    setAddedToRoutine(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* Header bar */}
      <header className="flex items-center justify-between px-6 pt-10 pb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span aria-hidden="true" className="text-lg">
            ←
          </span>
        </button>
        <h1 className="text-base font-semibold text-white">Today&apos;s Plan</h1>
        <button
          type="button"
          onClick={share}
          aria-label={copied ? 'Copied to clipboard' : 'Share with family'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ShareIcon />
        </button>
        {(copied || addedToRoutine) && (
          <span role="status" aria-live="polite" className="sr-only">
            {copied ? 'Plan copied to clipboard' : 'Added to your daily routine'}
          </span>
        )}
      </header>

      {/* AQI summary strip */}
      <div className="px-6 pb-4">
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: aqiData.colour }}
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
          >
            <span className="text-sm font-bold" style={{ color: aqiData.textColour }}>
              {aqiData.aqi}
            </span>
          </div>
          <div>
            <p className="text-xs text-white/70">{prefs.city.split(',')[0]}</p>
            <p className="text-sm font-semibold text-white">
              {AQI_BAND_LABELS[aqiData.band]} · -{plan.exposureReduction}% exposure
            </p>
          </div>
        </div>
      </div>

      {/* Time-slot thumbnail strip with glowing selected slot */}
      <div
        role="tablist"
        aria-label="Time slots"
        className="flex gap-3 overflow-x-auto px-6 pb-6"
        style={{ scrollbarWidth: 'none' }}
      >
        {plan.slots.map((slot, index) => {
          const isSelected = selectedSlotIndex === index;
          return (
            <button
              key={slot.time}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls="slot-panel"
              id={`slot-tab-${index}`}
              onClick={() => setSelectedSlotIndex(index)}
              style={isSelected ? { boxShadow: `0 0 22px ${aqiData.colour}88` } : undefined}
              className={`flex min-h-[60px] min-w-[104px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-4 py-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isSelected ? 'bg-white text-black' : 'bg-[#1C1C1E] text-white/80 hover:bg-white/15'
              }`}
            >
              <span className="text-xs font-bold">{slot.time}</span>
              <span className="text-[11px] font-normal">{slot.window}</span>
            </button>
          );
        })}
      </div>

      {/* Slot content */}
      <main
        id="main-content"
        aria-live="polite"
        aria-atomic="true"
        className="flex-1 overflow-y-auto"
      >
        <div role="tabpanel" id="slot-panel" aria-labelledby={`slot-tab-${selectedSlotIndex}`}>
          {/* White action card */}
          <div className="mx-6 mb-4 rounded-3xl bg-white p-5 text-gray-900">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              {selectedSlot.time} · {selectedSlot.window}
            </p>
            <h2 className="mt-2 text-base font-bold text-gray-950">{selectedSlot.action}</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-700">{selectedSlot.why}</p>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-gray-100 px-3 py-2">
              <span className="text-xs font-medium text-gray-600">Direct impact:</span>
              <span className="text-xs font-bold text-green-800">{selectedSlot.impact}</span>
            </div>
          </div>

          {/* Dark info table (#1C1C1E: best window, mask, purifier, windows, impact) */}
          <section
            aria-label="Protection settings"
            className="mx-6 mb-5 overflow-hidden rounded-3xl bg-[#1C1C1E]"
          >
            <div className="border-b border-white/10 px-5 py-3.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/70">
                Daily protection guide
              </h2>
            </div>
            <InfoRow label="Best window" value={plan.bestOutdoorWindow} />
            <InfoRow label="Mask" value={plan.maskAdvice} />
            <InfoRow label="Purifier" value={plan.purifierAdvice} />
            <InfoRow label="Windows" value={plan.windowsAdvice} />
            <InfoRow
              label="Impact"
              value={`-${plan.exposureReduction}% exposure${
                plan.co2SavedGrams > 0 ? ` · ${plan.co2SavedGrams}g CO2` : ''
              }`}
              isLast
            />
          </section>

          {/* Left-bar indoor tips */}
          <section aria-label="Indoor hacks" className="mb-5 px-6">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/70">
              Indoor hacks
            </h2>
            <div className="flex flex-col gap-3">
              {plan.indoor.map((tip, i) => (
                <div
                  key={i}
                  style={{ borderLeftColor: aqiData.colour }}
                  className="rounded-2xl border-l-4 bg-[#1C1C1E] px-4 py-4"
                >
                  <p className="text-sm leading-relaxed text-white">{tip.tip}</p>
                  <p className="mt-1.5 text-xs font-medium text-green-400">{tip.impact}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Sustainable swaps */}
          <section aria-label="Sustainable swaps" className="mb-5 px-6">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/70">
              Sustainable swaps
            </h2>
            <div className="flex flex-col gap-3">
              {plan.swaps.map((swap, i) => (
                <div
                  key={i}
                  style={{ borderLeftColor: '#22C55E' }}
                  className="rounded-2xl border-l-4 bg-[#1C1C1E] px-4 py-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-white/60 line-through">{swap.from}</span>
                    <span className="text-white/40" aria-hidden="true">
                      →
                    </span>
                    <span className="text-sm font-semibold text-white">{swap.to}</span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-green-400">{swap.impact}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Disclaimer */}
          <p className="px-6 pb-32 text-xs leading-relaxed text-white/60">{DISCLAIMER}</p>
        </div>
      </main>

      {/* Bottom white pill CTA "Add to my routine" + Share circle */}
      <nav
        aria-label="Plan actions"
        className="fixed bottom-0 left-0 right-0 flex items-center justify-center gap-3 bg-black/90 px-6 pb-6 pt-3 backdrop-blur-sm"
      >
        <PillButton
          variant="light"
          onClick={handleAddRoutine}
          className="focus-visible:outline-white"
          aria-label={addedToRoutine ? 'Added to my routine' : 'Add to my routine'}
        >
          {addedToRoutine ? 'Added to my routine' : 'Add to my routine'}
        </PillButton>
        <button
          type="button"
          onClick={share}
          aria-label={copied ? 'Copied to clipboard' : 'Share with family'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1C1C1E] text-white hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ShareIcon />
        </button>
      </nav>
    </div>
  );
}

function InfoRow({
  label,
  value,
  isLast = false,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}): JSX.Element {
  return (
    <div
      className={`flex items-center justify-between gap-4 px-5 py-3.5 ${
        isLast ? '' : 'border-b border-white/10'
      }`}
    >
      <span className="shrink-0 text-sm text-white/70">{label}</span>
      <span className="text-right text-sm font-medium text-white">{value}</span>
    </div>
  );
}
