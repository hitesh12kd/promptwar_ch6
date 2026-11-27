/**
 * src/components/AqiBadge.tsx
 * Displays AQI value + band label. Never uses colour as the only indicator —
 * the band label is always shown as text (WCAG 1.4.1 non-text colour).
 */

import type { AqiData } from '../types';
import { AQI_BAND_LABELS } from '../lib/constants';

interface AqiBadgeProps {
  aqiData: AqiData;
  size?: 'sm' | 'lg';
}

/**
 * Renders the AQI number and band label in the band's colour.
 * Text contrast meets 4.5:1 on all band backgrounds (white/black).
 */
export function AqiBadge({ aqiData, size = 'sm' }: AqiBadgeProps): JSX.Element {
  const isLarge = size === 'lg';

  return (
    <div
      style={{ backgroundColor: aqiData.colour, color: aqiData.textColour }}
      className={`inline-flex flex-col items-center justify-center rounded-2xl font-bold ${
        isLarge ? 'h-32 w-32 gap-1' : 'h-16 w-16 gap-0.5'
      }`}
      aria-label={`AQI ${aqiData.aqi}, ${AQI_BAND_LABELS[aqiData.band]}`}
    >
      <span className={isLarge ? 'text-5xl' : 'text-2xl'}>{aqiData.aqi}</span>
      <span className={isLarge ? 'text-xs font-medium' : 'text-[10px] font-medium'}>
        {AQI_BAND_LABELS[aqiData.band]}
      </span>
    </div>
  );
}
