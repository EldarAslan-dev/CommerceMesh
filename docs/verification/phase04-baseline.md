# Phase 04 — M0 Baseline Measurements (Pre-Redesign, Commit `4ffefca`)

Captured on 2026-12-11 against the published commit `4ffefca36e4f3c731af2065d1372c912982098e9` before any Phase 04 code changes, running against the live `commercemesh-finalcheck` Docker Compose stack (`http://127.0.0.1:5080`) and Vite production preview (`http://127.0.0.1:5175`). Raw machine-readable output is stored in [phase04-baseline.json](phase04-baseline.json); the 84 bulk 6-width baseline PNGs (`360/390/768/1024/1440/1920px` across 14 routes) were verified locally and excluded from Git via `.gitignore` (curated public screenshots live in `docs/assets/screenshots/`).

## 1. Existing Verification Suites (Baseline)

| Command | Result |
| --- | --- |
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run test` | PASS — 6/6 Vitest unit/component tests |
| `npm run build` | PASS — built in 1.50s, 0 chunk size warnings |
| `npm run test:e2e` (live isolated Compose) | PASS — 11/11 Playwright Chromium E2E tests (1.3m) |

## 2. Production Build & Initial Storefront JS Baseline

| Asset / Metric | Raw (kB) | Gzip (kB) |
| --- | ---: | ---: |
| Entry chunk (`index-*.js`) | `135.37` | `40.00` |
| Framework chunk (`framework-*.js`) | `311.09` | `98.32` |
| Storefront catalog chunk (`CatalogPage-*.js`) | `95.77` | `35.30` |
| API/Zod chunk (`api-*.js`) | `67.31` | `24.65` |
| Icons chunk (`icons-*.js`) | `17.18` | `6.21` |
| **Cold Chromium Home (`/`) JS total** | **`626.93`** | **`203.98`** |
| **Cold Chromium Catalog (`/catalog`) JS total** | **`626.93`** | **`203.98`** |

- **Phase 04 Initial Storefront JS Budget Ceiling:** `203.98 + 15.00 = 218.98 kB` gzip (and zero GSAP/ScrollTrigger or operator chunks in initial storefront load).

## 3. Lighthouse Mobile Preset & Authenticated Mobile Web Vitals (Baseline)

| Route | Method | Perf / A11y | LCP (ms) | CLS | TBT / Max Long Task (ms) |
| --- | --- | --- | ---: | ---: | ---: |
| Home (`/`, redirected to `/catalog`) | Lighthouse mobile preset (`390×844`) | 92 / 100 | `2593` | `0.1412` | `41` (TBT) |
| Catalog (`/catalog`) | Lighthouse mobile preset (`390×844`) | 91 / 100 | `2720` | `0.1412` | `20` (TBT) |
| Checkout (`/checkout`, auth) | Chromium mobile `PerformanceObserver` | — | `32` | `0.0000` | `0` (max long task) |
| Operator Dashboard (`/ops/sagas`, auth) | Chromium mobile `PerformanceObserver` | — | `348` | `0.0000` | `0` (max long task) |

*Baseline diagnosis: CLS (`0.1412`) and Home/Catalog mobile LCP (`2.59s–2.72s`) were caused by the `/` redirect hop and unreserved main/skeleton height shifting the footer during lazy hydration and catalog fetch.*
