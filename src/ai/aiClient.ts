/**
 * src/ai/aiClient.ts
 *
 * Single module for all AI text generation.
 * Uses Pollinations.ai free text endpoint (no key required).
 *
 * Contract:
 * - Returns a validated AiPlanResponse on success.
 * - Falls back to rules-engine output if the AI call fails, times out, or returns invalid JSON.
 * - Never exposes raw LLM text to the UI without schema validation.
 * - LLM output is always rendered as plain text — never as HTML.
 */

import { SYSTEM_PROMPT } from './systemPrompt';
import { validateAiResponse } from '../lib/validate';
import { getCachedAiPlan, setCachedAiPlan, hashObject } from '../lib/cache';
import { AI_TIMEOUT_MS } from '../lib/constants';
import type { AiFacts, AiPlanResponse, RulesOutput } from '../types';

/** Pollinations.ai OpenAI-compatible chat completions endpoint. No key required. */
const POLLINATIONS_ENDPOINT = 'https://text.pollinations.ai/';

/** Model alias on Pollinations. 'openai' routes to a capable free model. */
const MODEL = 'openai';

/** Tracks the last AI call time for client-side cooldown (anti-spam). */
let lastCallAt = 0;
/** Minimum gap between AI calls (ms) — prevents spam. */
const MIN_CALL_INTERVAL_MS = 5000;

/**
 * Calls the Pollinations AI endpoint with the facts object.
 * Returns the validated AI response, or null on any failure.
 *
 * @param facts - Deterministic facts from the rules engine
 * @returns AiPlanResponse or null (triggers fallback)
 */
export async function fetchAiPlan(facts: AiFacts): Promise<AiPlanResponse | null> {
  // Cooldown check
  const now = Date.now();
  if (now - lastCallAt < MIN_CALL_INTERVAL_MS) {
    return null; // Return null → caller uses cached/fallback result
  }

  // Cache hit
  const cacheKey = hashObject(facts);
  const cached = getCachedAiPlan(cacheKey);
  if (cached) {
    try {
      return validateAiResponse(JSON.parse(cached));
    } catch {
      // Cache entry is corrupt — fall through to fresh fetch
    }
  }

  lastCallAt = now;

  // AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await fetch(POLLINATIONS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            // facts is in the user message, NOT the instruction section — prevents prompt injection
            content: `Here are today's facts. Respond with JSON only.\n\nfacts: ${JSON.stringify(facts)}`,
          },
        ],
        temperature: 0.4, // Low temperature for consistent, factual output
        max_tokens: 1200,
      }),
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`AI endpoint returned ${response.status}`);
      return null;
    }

    const rawText = await response.text();

    // The endpoint may wrap JSON in markdown code blocks — strip them
    const cleaned = stripMarkdownCodeFence(rawText);

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      console.warn('AI response was not valid JSON');
      return null;
    }

    const validated = validateAiResponse(parsed);

    // Cache the successful response
    setCachedAiPlan(cacheKey, JSON.stringify(validated));

    return validated;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === 'AbortError') {
      console.warn('AI request timed out after', AI_TIMEOUT_MS, 'ms');
    } else {
      console.warn('AI request failed:', err);
    }
    return null;
  }
}

/**
 * Strips markdown code fences that some models add around JSON.
 * e.g. ```json\n{...}\n``` → {...}
 */
function stripMarkdownCodeFence(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced && fenced[1]) return fenced[1].trim();
  return text.trim();
}

/**
 * Builds the AiFacts object from rules-engine output + user preferences.
 * This is what gets sent to the LLM — only numbers from the rules engine.
 */
export function buildAiFacts(
  plan: RulesOutput,
  city: string,
  aqi: number,
  band: string,
  pm2_5: number,
  pm10: number,
  household: string,
  commute: string,
  cookingFuel: string
): AiFacts {
  return {
    city,
    aqi,
    band,
    pm2_5,
    pm10,
    household,
    commute,
    cookingFuel,
    exposureReduction: plan.exposureReduction,
    co2SavedGrams: plan.co2SavedGrams,
    bestOutdoorWindow: plan.bestOutdoorWindow,
    worstOutdoorWindow: plan.worstOutdoorWindow,
    date: new Date().toISOString().slice(0, 10),
  };
}
