/**
 * src/hooks/usePlan.ts
 * Builds the daily plan: runs the rules engine, then optionally enriches
 * the wording via the AI client. Falls back to pure rules engine on any AI failure.
 */

import { useState, useEffect } from 'react';
import { computePlan } from '../lib/rulesEngine';
import { fetchAiPlan, buildAiFacts } from '../ai/aiClient';
import type { AqiData, UserPreferences, RulesOutput } from '../types';

interface UsePlanResult {
  plan: RulesOutput | null;
  isAiEnriched: boolean;
  isLoadingAi: boolean;
}

/**
 * Returns the daily plan for the given AQI data + preferences.
 * Step 1: Synchronously computes the rules-engine plan (always works).
 * Step 2: Attempts to enrich wording via AI (may fall back silently).
 */
export function usePlan(aqiData: AqiData | null, prefs: UserPreferences | null): UsePlanResult {
  const [plan, setPlan] = useState<RulesOutput | null>(null);
  const [isAiEnriched, setIsAiEnriched] = useState(false);
  const [isLoadingAi, setIsLoadingAi] = useState(false);

  useEffect(() => {
    if (!aqiData || !prefs) {
      setPlan(null);
      return;
    }

    // Step 1: Instant deterministic plan
    const rulesPlan = computePlan(aqiData, prefs);
    setPlan(rulesPlan);
    setIsAiEnriched(false);

    // Step 2: Try to enrich with AI
    setIsLoadingAi(true);
    const facts = buildAiFacts(
      rulesPlan,
      prefs.city,
      aqiData.aqi,
      aqiData.band,
      aqiData.pm2_5,
      aqiData.pm10,
      prefs.household,
      prefs.commute,
      prefs.cookingFuel
    );

    let cancelled = false;

    fetchAiPlan(facts)
      .then(aiResponse => {
        if (cancelled || !aiResponse) return;

        // Merge AI wording over the rules-engine numbers
        // The AI response's impact, exposureReduction, etc. come from facts (rules engine)
        const enrichedPlan: RulesOutput = {
          ...rulesPlan,
          verdict: aiResponse.verdict,
          slots: aiResponse.slots.map((s, i) => ({
            ...rulesPlan.slots[i], // keep rules-engine time/window/impact
            action: s.action,
            why: s.why,
            // impact always from rules engine — never from LLM
          })),
          indoor: aiResponse.indoor.map((tip, i) => ({
            ...rulesPlan.indoor[i], // keep rules-engine impact
            tip: tip.tip,
          })),
          swaps: aiResponse.swaps.map((swap, i) => ({
            ...rulesPlan.swaps[i], // keep rules-engine impact
            from: swap.from,
            to: swap.to,
          })),
          familyNote: aiResponse.familyNote,
        };

        setPlan(enrichedPlan);
        setIsAiEnriched(true);
      })
      .catch(() => {
        // Silently fall back — rules-engine plan already set
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAi(false);
      });

    return (): void => {
      cancelled = true;
    };
  }, [aqiData, prefs]);

  return { plan, isAiEnriched, isLoadingAi };
}
