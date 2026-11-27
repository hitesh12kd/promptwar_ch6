# Air Report

> Your daily air quality guide for safer, greener living — built for families and communities dealing with severe winter smog and urban pollution.

Air Report is a **100% free, no-login, static PWA** that shows live AQI data and builds a personalised daily plan: when to go out, what to do indoors, how to cook cleaner, and what sustainable swaps will make a real difference. Every number comes from a deterministic rules engine; the AI only personalises the wording.

---

## Why it exists

Winter smog across South Asian cities routinely pushes AQI past 300. Most apps show the number and stop there. Air Report tells you *what to do about it*, tailored to your household (kids, elders, breathing conditions), how you commute, and what you cook with — with a quantified impact for every suggestion.

---

## Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                        Browser (PWA)                           │
│                                                                │
│  ┌─────────────────┐    ┌────────────────┐    ┌────────────┐  │
│  │  Onboarding     │    │   Home Screen  │    │  Report /  │  │
│  │  (city, house-  │───▶│  (live AQI,    │───▶│  Plan      │  │
│  │   hold, commute,│    │   summary)     │    │  Screens   │  │
│  │   fuel)         │    └───────┬────────┘    └─────┬──────┘  │
│  └─────────────────┘           │                   │          │
│                                ▼                   ▼          │
│              ┌─────────────────────────────────────────────┐  │
│              │           Data Layer (hooks)                 │  │
│              │  useAqi ──▶ Open-Meteo AQI API (no key)     │  │
│              │  usePlan──▶ Rules Engine (pure, instant)     │  │
│              │          ──▶ AI Client (Pollinations, 8s TO) │  │
│              └─────────────────────────────────────────────┘  │
│                                                                │
│              ┌─────────────────────────────────────────────┐  │
│              │           lib/                               │  │
│              │  rulesEngine.ts ── all numbers, no network  │  │
│              │  validate.ts    ── schema-checks all extern. │  │
│              │  cache.ts       ── 30-min TTL localStorage   │  │
│              │  constants.ts   ── no magic numbers          │  │
│              └─────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────┘

External APIs (no key, no auth):
  Open-Meteo Air Quality API  →  current pm2_5, pm10, us_aqi
  Open-Meteo Geocoding API    →  city → lat/lon
  Pollinations.ai             →  LLM wording personalisation (fallback if unavailable)

Static hosting: Vercel / Netlify / GitHub Pages
```

### Key design decisions

| Decision | Reasoning |
|---|---|
| **Rules engine first, LLM second** | Numbers are always deterministic. AI can be down or slow; the app still works. |
| **Validate every external payload** | `lib/validate.ts` rejects malformed/malicious data before it touches state. |
| **LLM output rendered as text only** | No `dangerouslySetInnerHTML`. LLM text is inserted via React's default text nodes. |
| **User input sanitised before any use** | Control-character stripping + max length + injection heuristic check. |
| **30-minute AQI cache** | Avoids hammering the API on every re-render; still fresh enough for daily use. |
| **AbortController everywhere** | 10s for AQI fetches, 8s for AI. Stale requests are cancelled on unmount. |

---

## Folder structure

```
src/
  ai/
    aiClient.ts        AI fetch + fallback + cache
    systemPrompt.ts    Fixed system prompt with few-shot examples
    __tests__/
  components/
    AqiBadge.tsx       AQI number + band label (colour + text, never colour-only)
    ErrorBoundary.tsx  Catches runtime errors, shows friendly fallback
    LoadingSpinner.tsx Respects prefers-reduced-motion
    PillButton.tsx     Reusable 44px+ pill button
    icons/index.tsx    Inline SVG icons (no external library)
  features/
    aqi/
      aqiService.ts    Open-Meteo fetch + geocoding + geolocation
    home/
      HomeScreen.tsx   Home: AQI hero, category chips, plan cards
    onboarding/
      OnboardingScreen.tsx  4-step city/household/commute/fuel flow
      __tests__/
    plan/
      PlanScreen.tsx   Dark plan detail: slots, indoor tips, swaps
    report/
      ReportScreen.tsx Hero gradient report + white sheet
  hooks/
    useAqi.ts          Fetches + caches AQI, cancels stale requests
    usePlan.ts         Rules engine → AI enrichment → fallback
    useShare.ts        Web Share API + clipboard fallback
  lib/
    cache.ts           localStorage cache with TTL
    constants.ts       All named constants (no magic numbers)
    rulesEngine.ts     Pure deterministic plan computation
    storage.ts         Typed preferences persistence
    validate.ts        Schema validation for all external data
    __tests__/
  types/
    index.ts           All shared TypeScript types
  App.tsx              Screen router + global state
  main.tsx             React mount
  index.css            Tailwind base + motion preferences
```

---

## How to run

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run all tests
npm test

# Run lint
npm run lint

# Production build
npm run build
```

No environment variables needed. No `.env` file. No API keys.

---

## Deploying

This is a pure static site. After `npm run build`:

**Vercel**: `vercel --prod` (or push to GitHub — Vercel auto-detects Vite)

**Netlify**: Drag the `dist/` folder onto [netlify.com/drop](https://app.netlify.com/drop)

**GitHub Pages**: Use [actions/deploy-pages](https://github.com/actions/deploy-pages) targeting the `dist/` folder

---

## Assumptions

1. **Target device**: 390px viewport (iPhone 15 form factor). The UI is centered and max-width capped at 430px on desktop.
2. **AQI standard**: US AQI (EPA breakpoints), which is what Open-Meteo reports in the `us_aqi` field.
3. **CO2 figures**: Approximate IPCC AR6 transport averages (1,900 g/10 km for car, 1,200 g for two-wheeler, 400 g for public transit). These are estimates for a typical South Asian commute and are labelled as such.
4. **Exposure reduction %**: Based on WHO and EPA guidance on activity timing and mask use — presented as estimates, not clinical measurements.
5. **Indoor plant advice**: Omitted. Published studies (e.g., NASA Clean Air Study) have been contested for realistic room-scale effectiveness. Only HEPA purifiers and ventilation timing are recommended.
6. **Pollinations.ai**: Used as the free LLM endpoint. If the service is unavailable or slow (>8 s), the rules-engine plan is shown instead — the app always works.
7. **Language**: English only in v1. The architecture supports a Hindi toggle (stretch goal) by swapping the system prompt language.
8. **City search**: Requires at least 2 characters before searching, with 400 ms debounce. Minimum viable for avoiding excessive API calls.
9. **Offline support**: The service worker caches the app shell and last AQI response. Offline users see the last report with a "last updated" timestamp.
10. **No backend**: All computation is client-side. User data (city + preferences) is stored only in localStorage, never sent to any server except the two Open-Meteo APIs (coordinates only, no PII).
11. **Medical disclaimer**: Shown on every screen. The system prompt enforces it in the AI output's `familyNote`. Not a substitute for professional medical advice.

---

## PWA offline behaviour

When offline:
- The app shell (HTML, CSS, JS) loads from the service worker cache.
- The last fetched AQI data is shown with a "last updated: HH:MM" label.
- The plan built from that cached AQI is shown normally.
- City search and AI enrichment fail gracefully (search shows error; AI falls back silently).

---

## Accessibility

- WCAG 2.2 AA target.
- All AQI bands shown as text, never colour-only.
- `aria-live="polite"` on AQI and plan sections.
- 44px minimum touch targets on all interactive elements.
- Keyboard navigable from top to bottom on all screens.
- Visible focus rings (2px black outline, 2px offset).
- `prefers-reduced-motion` respected — all animations disabled.
- `lang="en"` on the HTML element.
- Screen-reader-only labels on all icon buttons.
