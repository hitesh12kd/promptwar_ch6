# QUALITY.md — Air Report Quality Evidence

This table maps each quality criterion to concrete evidence in the codebase.

---

## Quality Bar Evidence

| Criterion | Evidence |
|---|---|
| **Code Quality** | Strict TypeScript (`noImplicitAny`, `noUnusedLocals`, `noUnusedParameters`). Folder structure: `src/{components,features,ai,lib,hooks,types}`. All constants in `lib/constants.ts` — zero magic numbers. JSDoc on all public functions in `lib/` and `ai/`. `ErrorBoundary` in `components/`. ESLint + Prettier configured (`eslint.config.js`, `.prettierrc`). Dead code excluded by `noUnusedLocals`. Single-purpose functions (longest: `computePlan` delegates to 5 sub-functions). |
| **Security** | No secrets anywhere (zero `.env` usage). LLM output rendered as React text nodes — no `dangerouslySetInnerHTML` anywhere. `validate.ts` schema-checks all API responses and AI output before state update. User input sanitised in `sanitiseUserInput()` (strips control chars, 100-char limit). `looksLikeInjection()` heuristic for prompt-injection attempts. User text goes in the user message, never the system prompt. Strict CSP meta tag in `index.html`. All fetches over HTTPS only. `AbortController` on every fetch (10s AQI, 8s AI). 5s AI cooldown + cache prevents spam. Geolocation only on explicit button click. No PII stored — only city name and lifestyle preferences in localStorage. `npm audit` reports **0 vulnerabilities** (`glob` and `minimatch` overridden to patched releases) and runs in CI. |
| **Efficiency** | Initial JS bundle: `react` (`45.21 kB` gzipped) + `index` (`18.12 kB` gzipped) = **63.33 kB gzipped** (total JS including lazy-loaded `ReportScreen` `1.65 kB` and `PlanScreen` `1.99 kB` is **66.97 kB gzipped**, well under the 150 KB limit). CSS is `4.40 kB` gzipped. No raster images — CSS/SVG only. AQI cached 30 min per city (`lib/cache.ts`) with offline stale fallback. AI results cached 30 min per input hash. Stale requests cancelled via `AbortController` in `useAqi`. Tailwind purges unused CSS at build time. |
| **Testing** | **109 tests passing across 8 test files** (`npm test`), with v8 coverage **97.5% lines / 100% functions** on `src/ai/**` and **94.4% lines / 95.12% functions** on `src/lib/**` (exceeding the 80% threshold). Files: `src/lib/__tests__/rulesEngine.test.ts` (48 tests: all 6 AQI band boundaries, exposure reduction, CO2 savings, timing, slots, indoor tips, swaps, family notes, `computePlan`), `src/lib/__tests__/validate.test.ts` (32 tests: valid/invalid/malicious payloads, injection checks), `src/lib/__tests__/cache.test.ts` (4 tests: TTL + stale offline fallback + hashing), `src/features/aqi/__tests__/aqiService.test.ts` (3 tests: Open-Meteo fetch, validation, offline fallback, geocoding), `src/ai/__tests__/aiClient.test.ts` (8 tests: mocked fetch success, HTTP 500, 8s timeout, bad JSON, schema failure, code-fence stripping, cache dedup), `src/features/onboarding/__tests__/OnboardingScreen.test.tsx` (8 tests), `src/features/report/__tests__/ReportScreen.test.tsx` (4 tests), `src/features/plan/__tests__/PlanScreen.test.tsx` (2 tests). CI: `.github/workflows/ci.yml` runs audit → lint → format-check → test → build → bundle-size check. |
| **Accessibility** | WCAG 2.2 AA target. `lang="en"` on `<html>`. Semantic landmarks: `<main>`, `<header>`, `<nav>`, `<section>`, `<fieldset>`. Real `<button>` and `<input>` elements throughout — no div-click hacks. All icon buttons have `aria-label`. `aria-live="polite"` on AQI hero (`HomeScreen`) and report main (`ReportScreen`, `PlanScreen`). AQI band always shown as text label alongside colour (`AqiBadge`, `AQI_BAND_LABELS`). Progress bar has `role="progressbar"` with `aria-valuenow/min/max`. Minimum 44px touch targets (`min-h-[44px]`, `min-w-[44px]`). Visible focus rings: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2`. `prefers-reduced-motion` respected in `index.css` (disables all animations) and in `LoadingSpinner` (`motion-safe:animate-spin`). All form inputs have associated labels (visible or `sr-only`). |
| **Problem Statement Alignment** | Every plan slot shows: (1) the city's live AQI as context, (2) a lifestyle-specific action (household × commute × cookingFuel), (3) a quantified impact (`-X% exposure`, `Xg CO2 saved`). Disclaimer shown on every screen and enforced in the AI prompt. AI is used only for wording — numbers always come from `lib/rulesEngine.ts`. Fallback ensures the app works with zero AI dependency. The app covers all stated lifestyle dimensions: household (kidsUnder5/elders/breathingIssues/adultsOnly), commute (car/twoWheeler/metroBus/walk), cooking fuel (lpg/induction/woodCoal). Indoor tips are evidence-based only (HEPA units, ventilation timing — no unproven plant claims). |

---

## Lighthouse Targets

The app is designed to score 90+ across all Lighthouse mobile categories:

| Category | Design choices |
|---|---|
| **Performance** | Lazy-loaded screens, no images, minimal dependencies, Vite code-splitting, 30-min cache, `<link rel="preconnect">` for Google Fonts |
| **Accessibility** | Semantic HTML, ARIA attributes, 4.5:1 contrast on all AQI backgrounds, keyboard navigation, focus rings |
| **Best Practices** | HTTPS-only fetches, CSP meta tag, no `dangerouslySetInnerHTML`, PWA manifest, service worker |
| **SEO** | `<meta name="description">`, `lang` attribute, semantic headings, `<title>` |

*Note: Actual Lighthouse scores depend on the deployment environment and network conditions. Run `npx lighthouse https://your-deployment-url --view` after deployment.*
