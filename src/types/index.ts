/**
 * src/types/index.ts
 * Central type definitions for Air Report. All shared types live here.
 * No `any` types — TypeScript strict mode is enforced across the project.
 */

// ─── Onboarding / User Preferences ──────────────────────────────────────────

/** Members of the user's household that affect advice sensitivity. */
export type HouseholdMember = 'kidsUnder5' | 'elders' | 'breathingIssues' | 'adultsOnly';

/** How the user gets around — affects CO2 and exposure estimates. */
export type CommuteType = 'car' | 'twoWheeler' | 'metroBus' | 'walk';

/** Primary cooking energy source — affects indoor air quality advice. */
export type CookingFuel = 'lpg' | 'induction' | 'woodCoal';

/** Everything we know about a user's situation. Stored in localStorage. */
export interface UserPreferences {
  city: string;
  latitude: number;
  longitude: number;
  household: HouseholdMember;
  commute: CommuteType;
  cookingFuel: CookingFuel;
  /** ISO timestamp of last onboarding save */
  savedAt: string;
}

// ─── AQI / Air Quality Data ──────────────────────────────────────────────────

/** US AQI category bands with numeric thresholds. */
export type AqiBand =
  'Good' | 'Moderate' | 'Sensitive' | 'Unhealthy' | 'VeryUnhealthy' | 'Hazardous';

/** Raw response shape from Open-Meteo Air Quality API (validated before use). */
export interface OpenMeteoAqiResponse {
  current: {
    time: string;
    interval: number;
    pm2_5: number;
    pm10: number;
    us_aqi: number;
  };
  current_units: {
    time: string;
    interval: string;
    pm2_5: string;
    pm10: string;
    us_aqi: string;
  };
  latitude: number;
  longitude: number;
  timezone: string;
  timezone_abbreviation: string;
  utc_offset_seconds: number;
}

/** Raw response shape from Open-Meteo Geocoding API (validated before use). */
export interface OpenMeteoGeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  country_code: string;
  admin1?: string;
}

export interface OpenMeteoGeoResponse {
  results?: OpenMeteoGeoResult[];
}

/** Processed AQI data ready for display and rules engine. */
export interface AqiData {
  aqi: number;
  pm2_5: number;
  pm10: number;
  band: AqiBand;
  /** Colour hex for the band */
  colour: string;
  /** Colour hex for text on this background (black or white for 4.5:1 contrast) */
  textColour: string;
  fetchedAt: string;
}

// ─── Rules Engine Output ─────────────────────────────────────────────────────

/** A single time slot in the daily plan. */
export interface TimeSlot {
  time: 'Morning' | 'Noon' | 'Evening';
  /** e.g. "06:00–08:00" */
  window: string;
  action: string;
  why: string;
  /** e.g. "-30% exposure" */
  impact: string;
}

/** An indoor air quality tip. */
export interface IndoorTip {
  tip: string;
  impact: string;
}

/** A sustainable swap suggestion. */
export interface Swap {
  from: string;
  to: string;
  impact: string;
}

/** Full output of the deterministic rules engine. */
export interface RulesOutput {
  verdict: string;
  slots: TimeSlot[];
  indoor: IndoorTip[];
  swaps: Swap[];
  familyNote: string;
  /** Percentage reduction in exposure vs doing nothing */
  exposureReduction: number;
  /** Grams of CO2 saved vs baseline commute */
  co2SavedGrams: number;
  /** Best hours window to be outdoors */
  bestOutdoorWindow: string;
  /** Worst hours window to avoid outdoor exposure */
  worstOutdoorWindow: string;
  /** Mask recommendation derived from band and household */
  maskAdvice: string;
  /** Air purifier speed recommendation */
  purifierAdvice: string;
  /** Window ventilation rule */
  windowsAdvice: string;
}

// ─── AI Layer ────────────────────────────────────────────────────────────────

/** The structured JSON that the AI must return. Validated by Zod-like schema. */
export interface AiPlanResponse {
  verdict: string;
  slots: Array<{
    time: string;
    window: string;
    action: string;
    why: string;
    impact: string;
  }>;
  indoor: Array<{ tip: string; impact: string }>;
  swaps: Array<{ from: string; to: string; impact: string }>;
  familyNote: string;
}

/** Facts object passed to the LLM. Contains only numbers from the rules engine. */
export interface AiFacts {
  city: string;
  aqi: number;
  band: string;
  pm2_5: number;
  pm10: number;
  household: string;
  commute: string;
  cookingFuel: string;
  exposureReduction: number;
  co2SavedGrams: number;
  bestOutdoorWindow: string;
  worstOutdoorWindow: string;
  date: string;
}

// ─── App State ───────────────────────────────────────────────────────────────

/** Which screen is visible. */
export type Screen = 'onboarding' | 'home' | 'report' | 'plan';

/** Global app state. */
export interface AppState {
  screen: Screen;
  preferences: UserPreferences | null;
  aqiData: AqiData | null;
  plan: RulesOutput | null;
  isLoadingAqi: boolean;
  isLoadingAi: boolean;
  error: string | null;
}
