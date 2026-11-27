/**
 * src/hooks/useShare.ts
 * Web Share API hook with clipboard fallback.
 * Generates WhatsApp-friendly plain text — no HTML, no emojis.
 */

import { useState, useCallback } from 'react';
import type { AqiData, RulesOutput } from '../types';
import { AQI_BAND_LABELS, DISCLAIMER } from '../lib/constants';

interface UseShareResult {
  share: () => Promise<void>;
  copied: boolean;
}

/**
 * Builds a plain-text share message from the current plan.
 */
function buildShareText(aqiData: AqiData, plan: RulesOutput, city: string): string {
  const lines: string[] = [
    `Air Report — ${city}`,
    `AQI: ${aqiData.aqi} (${AQI_BAND_LABELS[aqiData.band]})`,
    '',
    plan.verdict,
    '',
    "TODAY'S PLAN:",
    ...plan.slots.map(s => `  ${s.time} (${s.window}): ${s.action}`),
    '',
    `Exposure with this plan: -${plan.exposureReduction}%`,
    plan.co2SavedGrams > 0 ? `CO2 saved: ${plan.co2SavedGrams} g` : '',
    '',
    'INDOOR TIPS:',
    ...plan.indoor.map((t, i) => `  ${i + 1}. ${t.tip}`),
    '',
    DISCLAIMER,
    '',
    'Get your report: https://air-report.app',
  ].filter(l => l !== undefined);

  return lines.join('\n');
}

/**
 * Returns a share function that uses the Web Share API when available,
 * falling back to clipboard copy.
 */
export function useShare(
  aqiData: AqiData | null,
  plan: RulesOutput | null,
  city: string
): UseShareResult {
  const [copied, setCopied] = useState(false);

  const share = useCallback(async () => {
    if (!aqiData || !plan) return;

    const text = buildShareText(aqiData, plan, city);

    if (navigator.share) {
      try {
        await navigator.share({
          title: `Air Report — ${city}`,
          text,
        });
        return;
      } catch {
        // User cancelled share or API not fully supported — fall through to clipboard
      }
    }

    // Clipboard fallback
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard also failed — silent fail (rare)
    }
  }, [aqiData, plan, city]);

  return { share, copied };
}
