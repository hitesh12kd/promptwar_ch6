/**
 * src/lib/rulesEngine.ts
 * Deterministic rules engine — pure functions, zero side effects, no network.
 *
 * ALL numbers shown to users originate here. The LLM only personalises wording.
 * This file is covered by unit tests in src/lib/__tests__/rulesEngine.test.ts.
 */

import type {
  AqiBand,
  AqiData,
  UserPreferences,
  RulesOutput,
  TimeSlot,
  IndoorTip,
  Swap,
} from '../types';
import {
  AQI_BAND_THRESHOLDS,
  AQI_BAND_COLOURS,
  AQI_BAND_TEXT_COLOURS,
  EXPOSURE_REDUCTION_BY_BAND,
  CO2_PER_10KM,
  CO2_SAVED_CAR_TO_METRO,
  BEST_WINDOW_WINTER,
  WORST_WINDOW_WINTER,
  BEST_WINDOW_GOOD,
  WORST_WINDOW_GOOD,
} from './constants';

// ─── Band Classification ──────────────────────────────────────────────────────

/**
 * Maps a numeric US AQI value to a named band.
 * Uses the standard EPA breakpoints.
 *
 * @param aqi - US AQI value (0–500+)
 * @returns AqiBand string
 */
export function classifyAqiBand(aqi: number): AqiBand {
  if (aqi < AQI_BAND_THRESHOLDS.MODERATE_MIN) return 'Good';
  if (aqi < AQI_BAND_THRESHOLDS.SENSITIVE_MIN) return 'Moderate';
  if (aqi < AQI_BAND_THRESHOLDS.UNHEALTHY_MIN) return 'Sensitive';
  if (aqi < AQI_BAND_THRESHOLDS.VERY_UNHEALTHY_MIN) return 'Unhealthy';
  if (aqi < AQI_BAND_THRESHOLDS.HAZARDOUS_MIN) return 'VeryUnhealthy';
  return 'Hazardous';
}

/**
 * Builds a full AqiData record from raw API values.
 *
 * @param aqi   - US AQI integer
 * @param pm2_5 - PM2.5 µg/m³
 * @param pm10  - PM10 µg/m³
 * @param fetchedAt - ISO timestamp of fetch
 */
export function buildAqiData(aqi: number, pm2_5: number, pm10: number, fetchedAt: string): AqiData {
  const band = classifyAqiBand(aqi);
  return {
    aqi,
    pm2_5,
    pm10,
    band,
    colour: AQI_BAND_COLOURS[band],
    textColour: AQI_BAND_TEXT_COLOURS[band],
    fetchedAt,
  };
}

// ─── Impact Calculations ──────────────────────────────────────────────────────

/**
 * Calculates the exposure reduction percentage achievable by following the plan.
 * Sensitive household members (kids, elders) get a +5 bonus from stricter advice.
 *
 * @param band - AQI band for the day
 * @param household - user's household type
 * @returns whole-number percentage (e.g. 35)
 */
export function calcExposureReduction(
  band: AqiBand,
  household: UserPreferences['household']
): number {
  const base = EXPOSURE_REDUCTION_BY_BAND[band];
  const bonus =
    household === 'kidsUnder5' || household === 'elders' || household === 'breathingIssues' ? 5 : 0;
  return Math.min(base + bonus, 80); // cap at 80% — no plan eliminates all exposure
}

/**
 * Calculates CO2 saved (grams) versus the user's default commute.
 * Returns 0 if the user already walks or takes public transit.
 *
 * @param commute - user's commute type
 * @returns grams of CO2 saved per 10 km trip
 */
export function calcCo2Saved(commute: UserPreferences['commute']): number {
  if (commute === 'walk' || commute === 'metroBus') return 0;
  if (commute === 'car') return CO2_SAVED_CAR_TO_METRO;
  if (commute === 'twoWheeler') return CO2_PER_10KM.twoWheeler - CO2_PER_10KM.metroBus;
  return 0;
}

// ─── Timing Advice ───────────────────────────────────────────────────────────

/**
 * Returns best and worst outdoor windows based on AQI band.
 * In severe conditions (Unhealthy+) avoid peak pollution hours (08–21).
 */
export function getTimingWindows(band: AqiBand): {
  bestOutdoorWindow: string;
  worstOutdoorWindow: string;
} {
  if (band === 'Good' || band === 'Moderate') {
    return { bestOutdoorWindow: BEST_WINDOW_GOOD, worstOutdoorWindow: WORST_WINDOW_GOOD };
  }
  return { bestOutdoorWindow: BEST_WINDOW_WINTER, worstOutdoorWindow: WORST_WINDOW_WINTER };
}

// ─── Time Slot Advice ─────────────────────────────────────────────────────────

/**
 * Builds the three-slot daily plan (Morning / Noon / Evening).
 * Advice is tailored to band + household + commute + cooking fuel.
 */
export function buildTimeSlots(
  band: AqiBand,
  prefs: UserPreferences,
  exposureReduction: number
): TimeSlot[] {
  const { household, commute, cookingFuel } = prefs;
  const isVulnerable =
    household === 'kidsUnder5' || household === 'elders' || household === 'breathingIssues';

  const slots: TimeSlot[] = [
    buildMorningSlot(band, commute, isVulnerable, exposureReduction),
    buildNoonSlot(band, cookingFuel, isVulnerable),
    buildEveningSlot(band, commute, isVulnerable, exposureReduction),
  ];
  return slots;
}

function buildMorningSlot(
  band: AqiBand,
  commute: CommuteType,
  isVulnerable: boolean,
  exposureReduction: number
): TimeSlot {
  const isSevere = band === 'Unhealthy' || band === 'VeryUnhealthy' || band === 'Hazardous';
  const isMild = band === 'Good' || band === 'Moderate';

  let action: string;
  let why: string;

  if (isSevere) {
    action = isVulnerable
      ? 'Stay indoors. Avoid all outdoor activity. Seal window gaps with damp cloth.'
      : `Use an N95 mask if going out. Delay commute until after 09:00 if possible.`;
    why = `AQI ${band}: peak pollution settles overnight. Early morning air is thickest with PM2.5.`;
  } else if (band === 'Sensitive') {
    action = isVulnerable
      ? 'Short outdoor walk only — under 20 minutes. Keep pace gentle.'
      : `Commute during ${BEST_WINDOW_WINTER}. Use metro/bus if possible.`;
    why = 'AQI is in the sensitive range. Shorter outdoor exposure significantly reduces intake.';
  } else {
    action = isMild
      ? 'Good time for a walk or outdoor exercise. Enjoy the cleaner air.'
      : 'Normal morning routine — air quality is acceptable.';
    why = 'AQI is acceptable. Normal activity is fine.';
  }

  const commuteNote =
    commute === 'car'
      ? ' Switch to metro/bus to cut both exposure and emissions.'
      : commute === 'twoWheeler'
        ? ' Two-wheelers expose you directly to roadside fumes — consider metro today.'
        : '';

  return {
    time: 'Morning',
    window: '06:00–10:00',
    action: action + commuteNote,
    why,
    impact: `-${exposureReduction}% exposure vs unplanned day`,
  };
}

function buildNoonSlot(band: AqiBand, cookingFuel: CookingFuel, isVulnerable: boolean): TimeSlot {
  const isSevere = band === 'Unhealthy' || band === 'VeryUnhealthy' || band === 'Hazardous';

  let action: string;
  let why: string;
  let impact: string;

  const cookingNote =
    cookingFuel === 'woodCoal'
      ? ' Wood/coal cooking produces heavy indoor PM2.5. Cross-ventilate kitchen aggressively or cook outside if safe.'
      : cookingFuel === 'lpg'
        ? ' Open the kitchen window while cooking — LPG produces NO2 that builds up indoors.'
        : ' Induction cooking: no indoor combustion fumes. Keep kitchen ventilated anyway.';

  if (isSevere) {
    action = `Eat lunch indoors. Keep windows closed.${cookingNote}`;
    why = `Outdoor AQI is at its highest midday. Indoor air (even imperfect) is safer.`;
    impact = isVulnerable ? '-40% indoor PM2.5 vs open windows' : '-25% PM2.5 vs going out';
  } else if (band === 'Sensitive') {
    action = `Brief outdoor lunch is okay — under 30 min.${cookingNote}`;
    why =
      'Midday AQI is elevated but manageable for healthy adults. Vulnerable household — keep it short.';
    impact = '-15% exposure vs extended outdoor time';
  } else {
    action = `Normal lunch routine.${cookingNote}`;
    why = 'AQI is in a healthy range midday.';
    impact = 'Minimal — air is clean';
  }

  return { time: 'Noon', window: '12:00–14:00', action, why, impact };
}

function buildEveningSlot(
  band: AqiBand,
  commute: CommuteType,
  isVulnerable: boolean,
  exposureReduction: number
): TimeSlot {
  const isSevere = band === 'Unhealthy' || band === 'VeryUnhealthy' || band === 'Hazardous';

  let action: string;
  let why: string;

  if (isSevere) {
    action = isVulnerable
      ? 'No outdoor evening activity. Run air purifier on high for 2 hours before bedtime.'
      : 'Commute home by 18:00 if possible. Wear N95. Skip outdoor exercise tonight.';
    why =
      'Evening temperature inversions trap pollutants near ground level — concentrations peak again at dusk.';
  } else if (band === 'Sensitive') {
    action = isVulnerable
      ? 'Light indoor exercise only. Purifier on medium for 1 hour before sleep.'
      : 'Evening walk is okay — keep it under 30 minutes and avoid main roads.';
    why = 'AQI improves slightly post-sunset but remains in the sensitive range.';
  } else {
    action = 'Normal evening routine. Brief outdoor walk is fine.';
    why = 'Air quality is acceptable for evening activity.';
  }

  const commuteNote =
    commute === 'car'
      ? ' Carpooling or metro this evening saves 1,500 g CO2 and cuts your roadside exposure.'
      : '';

  return {
    time: 'Evening',
    window: '18:00–21:00',
    action: action + commuteNote,
    why,
    impact: `-${Math.round(exposureReduction * 0.6)}% cumulative daily exposure`,
  };
}

// ─── Indoor Tips ──────────────────────────────────────────────────────────────

/**
 * Returns 3 evidence-based indoor tips for the given band and household.
 * Plant suggestions: only if there is published evidence (HEPA purifiers are more effective).
 */
export function buildIndoorTips(band: AqiBand, prefs: UserPreferences): IndoorTip[] {
  const isSevere = band === 'Unhealthy' || band === 'VeryUnhealthy' || band === 'Hazardous';
  const { household, cookingFuel } = prefs;

  const tips: IndoorTip[] = [];

  // Tip 1: Ventilation windows
  if (isSevere) {
    tips.push({
      tip: 'Keep windows shut between 08:00 and 20:00. Open briefly (10 min) for a fresh-air purge at 06:00.',
      impact: 'Reduces indoor PM2.5 infiltration by up to 50%',
    });
  } else if (band === 'Sensitive') {
    tips.push({
      tip: 'Ventilate between 06:00–08:00 when outdoor AQI is lowest. Close windows by 09:00.',
      impact: 'Cuts indoor PM2.5 by ~30% vs keeping windows open all day',
    });
  } else {
    tips.push({
      tip: 'Cross-ventilate morning and evening. Keep airflow moving to dilute any cooking fumes.',
      impact: 'Maintains CO2 and VOC levels within healthy range',
    });
  }

  // Tip 2: Purifier / source control
  if (isSevere || band === 'Sensitive') {
    tips.push({
      tip: 'Run a HEPA air purifier (or DIY box-fan + filter) in your main living area and bedroom. Set to high for 1 hour, then medium.',
      impact: 'HEPA units reduce PM2.5 by 50–80% in a closed room (source: EPA indoor air studies)',
    });
  } else {
    tips.push({
      tip: 'Run a HEPA purifier at low speed as background filtration, especially during cooking.',
      impact: 'Cuts cooking-generated PM2.5 spikes by ~40%',
    });
  }

  // Tip 3: Cooking / household source
  if (cookingFuel === 'woodCoal') {
    tips.push({
      tip: 'Wood and coal cooking generates heavy PM2.5 indoors. Use a pressure cooker, reduce cook time, or switch one meal to induction.',
      impact:
        'Switching one coal-cooked meal to induction cuts indoor PM2.5 by ~60% for that session',
    });
  } else if (cookingFuel === 'lpg') {
    tips.push({
      tip: 'Keep the kitchen exhaust fan on while cooking with LPG. It removes NO2 that builds up faster than you can smell it.',
      impact: 'Exhaust ventilation reduces NO2 to safe levels within 10 minutes',
    });
  } else {
    tips.push({
      tip: 'Induction cooking generates no combustion fumes. Focus ventilation on dusting and cleaning — vacuum with HEPA filter to avoid resuspending indoor particles.',
      impact: 'HEPA vacuuming reduces settled PM2.5 that re-enters air by 80%',
    });
  }

  if (household === 'kidsUnder5' && isSevere) {
    // Replace tip 1 for children's safety
    tips[0] = {
      tip: "Children's bedrooms: seal window gaps with tape on severe days. Purifier at high 2 hours before nap time.",
      impact: 'Children breathe 50% more air per body weight — sealed rooms cut their dose by ~55%',
    };
  }

  return tips;
}

// ─── Sustainable Swaps ────────────────────────────────────────────────────────

/**
 * Returns 3 sustainable swap suggestions tailored to the user's lifestyle.
 */
export function buildSwaps(band: AqiBand, prefs: UserPreferences): Swap[] {
  const { commute, cookingFuel, household } = prefs;
  const co2Saved = calcCo2Saved(commute);
  const swaps: Swap[] = [];

  // Commute swap
  if (commute === 'car') {
    swaps.push({
      from: 'Driving alone to work',
      to: 'Metro or bus',
      impact: `Saves ${co2Saved} g CO2 per 10 km trip. Reduces roadside PM2.5 inhalation by ~40%.`,
    });
  } else if (commute === 'twoWheeler') {
    swaps.push({
      from: 'Two-wheeler on high-AQI days',
      to: 'Metro/bus or WFH',
      impact: `Saves ${co2Saved} g CO2 per 10 km. Shields you from open-air roadside peaks.`,
    });
  } else if (commute === 'metroBus') {
    swaps.push({
      from: 'Ride-hailing for short trips',
      to: 'Walk or cycle (< 3 km)',
      impact: 'Saves 400–1900 g CO2. Zero vehicle emissions near ground level.',
    });
  } else {
    swaps.push({
      from: 'Driving on occasional trips',
      to: 'Stay walking/cycling',
      impact: 'Your walk commute already saves ~1900 g CO2 per 10 km vs a solo car.',
    });
  }

  // Cooking swap
  if (cookingFuel === 'woodCoal') {
    swaps.push({
      from: 'Wood or coal for all cooking',
      to: 'Induction for one daily meal',
      impact:
        'Induction produces zero indoor combustion fumes. One switched meal cuts kitchen PM2.5 by ~60%.',
    });
  } else if (cookingFuel === 'lpg') {
    swaps.push({
      from: 'LPG without ventilation',
      to: 'LPG + exhaust fan always on',
      impact: 'Exhaust fan removes NO2 within 10 min. Free habit change — no cost.',
    });
  } else {
    swaps.push({
      from: 'Plastic food packaging (heating in microwave)',
      to: 'Glass or ceramic containers',
      impact: 'Reduces VOC release when heating. No toxin absorption concern in food.',
    });
  }

  // Household / lifestyle swap
  if (household === 'kidsUnder5' || household === 'breathingIssues') {
    swaps.push({
      from: 'Synthetic room fresheners or incense indoors',
      to: 'No fragrance on high-AQI days',
      impact: 'Incense and sprays add VOCs and PM2.5 to already-polluted indoor air.',
    });
  } else if (band === 'Unhealthy' || band === 'VeryUnhealthy' || band === 'Hazardous') {
    swaps.push({
      from: 'Outdoor jog during peak AQI hours',
      to: 'Indoor yoga or bodyweight exercise',
      impact: `On ${band} air days, outdoor exercise multiplies PM2.5 intake 3–5x due to heavy breathing. Indoor exercise is safer.`,
    });
  } else {
    swaps.push({
      from: 'Single-use plastic water bottles',
      to: 'Reusable insulated bottle',
      impact:
        'Saves ~200 g CO2 per replaced bottle. Keeps hydration up — important for PM2.5 recovery.',
    });
  }

  return swaps;
}

// ─── Family Note ──────────────────────────────────────────────────────────────

/**
 * Short household-specific note (1–2 sentences).
 */
export function buildFamilyNote(band: AqiBand, household: UserPreferences['household']): string {
  if (household === 'kidsUnder5') {
    if (band === 'Good' || band === 'Moderate')
      return 'Children can play outdoors normally today. Keep play sessions under 60 minutes and rinse hands and face afterwards.';
    if (band === 'Sensitive')
      return 'Keep outdoor play short — 20 minutes maximum. Rinse faces and hands when children come indoors.';
    return 'Keep children indoors today. Run the purifier in their room. This is not a school absence recommendation — follow school guidance.';
  }
  if (household === 'elders') {
    if (band === 'Good' || band === 'Moderate')
      return 'Air is acceptable for older adults. Gentle outdoor walks are fine.';
    if (band === 'Sensitive')
      return 'Older adults should shorten outdoor exposure to under 20 minutes and avoid high-traffic areas.';
    return 'Older adults should stay indoors. Ensure adequate ventilation and run purifier at medium speed.';
  }
  if (household === 'breathingIssues') {
    if (band === 'Good' || band === 'Moderate')
      return 'Air quality is in a manageable range. Keep rescue inhaler or medication accessible as a precaution.';
    if (band === 'Sensitive')
      return 'Those with asthma or COPD should stay indoors or wear an N95. Have medication ready.';
    return 'Severe air quality: stay indoors with purifier running. If symptoms worsen, contact a healthcare provider.';
  }
  // adultsOnly
  if (band === 'Good' || band === 'Moderate')
    return 'Air quality is healthy for all adults. No special precautions needed beyond the routine.';
  if (band === 'Sensitive')
    return 'Most healthy adults will be fine following the plan. Limit strenuous outdoor exercise.';
  return 'Even healthy adults should minimise outdoor exposure today. Follow the plan closely.';
}

/**
 * Returns concise operational advice for mask, purifier, and windows
 * used in the Plan detail dark info table.
 */
export function getProtectionSummary(
  band: AqiBand,
  household: UserPreferences['household']
): { maskAdvice: string; purifierAdvice: string; windowsAdvice: string } {
  const isVulnerable =
    household === 'kidsUnder5' || household === 'elders' || household === 'breathingIssues';

  if (band === 'Good') {
    return {
      maskAdvice: 'Not needed',
      purifierAdvice: 'Low during cooking',
      windowsAdvice: 'Open for cross-ventilation',
    };
  }
  if (band === 'Moderate') {
    return {
      maskAdvice: isVulnerable ? 'Optional near traffic' : 'Not needed',
      purifierAdvice: 'Low background',
      windowsAdvice: 'Open 07:00–19:00',
    };
  }
  if (band === 'Sensitive') {
    return {
      maskAdvice: isVulnerable ? 'N95 / FFP2 outdoors' : 'N95 near busy roads',
      purifierAdvice: 'Medium speed',
      windowsAdvice: 'Open 06:00–08:00 only',
    };
  }
  return {
    maskAdvice: 'Fitted N95 / FFP2 outdoors',
    purifierAdvice: 'High 2h before sleep, then Medium',
    windowsAdvice: 'Keep shut 08:00–20:00 (10m purge at 06:00)',
  };
}

// ─── Main Entry Point ─────────────────────────────────────────────────────────

/**
 * Top-level function: takes AQI data + user preferences → full plan output.
 * This is the single source of truth for all numbers shown to users.
 *
 * @param aqiData   - Validated AQI data from Open-Meteo
 * @param prefs     - User preferences from onboarding
 * @returns RulesOutput containing plan, stats, and advice
 */
export function computePlan(aqiData: AqiData, prefs: UserPreferences): RulesOutput {
  const { band } = aqiData;
  const exposureReduction = calcExposureReduction(band, prefs.household);
  const co2SavedGrams = calcCo2Saved(prefs.commute);
  const { bestOutdoorWindow, worstOutdoorWindow } = getTimingWindows(band);
  const { maskAdvice, purifierAdvice, windowsAdvice } = getProtectionSummary(band, prefs.household);

  const slots = buildTimeSlots(band, prefs, exposureReduction);
  const indoor = buildIndoorTips(band, prefs);
  const swaps = buildSwaps(band, prefs);
  const familyNote = buildFamilyNote(band, prefs.household);

  const verdict = buildVerdict(band, aqiData.aqi, prefs.city);

  return {
    verdict,
    slots,
    indoor,
    swaps,
    familyNote,
    exposureReduction,
    co2SavedGrams,
    bestOutdoorWindow,
    worstOutdoorWindow,
    maskAdvice,
    purifierAdvice,
    windowsAdvice,
  };
}

function buildVerdict(band: AqiBand, aqi: number, city: string): string {
  const cityName = city.split(',')[0].trim();
  if (band === 'Good')
    return `Air quality in ${cityName} is good today (AQI ${aqi}). Normal outdoor activities are safe.`;
  if (band === 'Moderate')
    return `Air quality in ${cityName} is moderate (AQI ${aqi}). Unusually sensitive individuals may notice mild effects.`;
  if (band === 'Sensitive')
    return `AQI is ${aqi} in ${cityName} — in the sensitive range. Reduce prolonged outdoor exertion.`;
  if (band === 'Unhealthy')
    return `AQI ${aqi} in ${cityName}: unhealthy for everyone. Limit outdoor time and follow today's plan.`;
  if (band === 'VeryUnhealthy')
    return `AQI ${aqi} — very unhealthy air in ${cityName}. Stay indoors and run your purifier.`;
  return `AQI ${aqi} in ${cityName}: hazardous conditions. Avoid all outdoor exposure today.`;
}

// Re-export types used in the function signatures for convenience
type CommuteType = UserPreferences['commute'];
type CookingFuel = UserPreferences['cookingFuel'];
