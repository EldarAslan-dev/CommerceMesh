# CommerceMesh Phase 04 — Frontend Redesign Strategy & Data Inventory

## 1. Existing Frontend Audit Summary (M0)

- **Routes (14 total after adding dedicated Home):**
  - Public: `/` (previously redirected to `/catalog`; upgraded to dedicated `HomePage` storytelling & discovery), `/catalog`, `/cart`, `/login`, `/register`, `/403`, `*` (404).
  - Customer (`ProtectedRoute` + `RoleRoute('Customer')`): `/checkout`, `/orders`, `/orders/:id`.
  - Operator (`ProtectedRoute` + `RoleRoute('Operator')`, lazy shell `AppLayout`): `/ops` -> `/ops/sagas`, `/ops/sagas`, `/ops/sagas/:id`, `/ops/events`, `/ops/services`, `/ops/catalog`, `/ops/inventory`.
- **Current Tokens & Typography:** Flat 6-color Pistachio palette with system `Inter, 'Segoe UI', system-ui` font stack (no self-hosted variable fonts). Status colors previously reused green (`--success: #286339` / `#A6E58F`) derived from the brand green scale.
- **Current Motion:** Minimal — only one 6px card mount transition in `ProductCard` using `LazyMotion` (`domAnimation`). No shared motion tokens, no status transition choreography, no homepage scroll storytelling.
- **Current i18n:** Hardcoded Azerbaijani strings across components, Zod schemas, `errors.ts`, and `format.ts` (`az-AZ` hardcoded). `errors.ts` and `ProductEditor.tsx` also parsed English `serverTitle` strings directly.
- **Imagery Audit:** Existing visual assets are `Client/public/brand/mark.svg` and `Client/public/brand/favicon.svg`. No product photography exists in the repository or API contract. Per policy, zero stock/hotlinked/fabricated product photos will be added; product cards use deterministic, original SVG/CSS "Mesh Node" compositions seeded by product SKU/ID with reserved aspect ratios.

---

## 2. Operator Console Data Inventory (Strict Contract Boundary)

Every operator view, counter, badge, and timeline uses **only** the fields returned by the verified Phase 01 Gateway API:

| Route | Gateway Endpoint(s) | Exact Fields Returned | Permitted UI Visualizations |
| --- | --- | --- | --- |
| `/ops/sagas` | `GET /api/ops/sagas?state=&page=&pageSize=` | `page`, `pageSize`, `totalCount`, `items[].{orderId, step, status, deadlineAt, reservationId, paymentId, lastEventId, failureCode, version, awaitingRelease, awaitingRefund}` | Real `totalCount` + current-page step counts (active / compensating / confirmed / failed), filterable primary data table (stacked cards on narrow mobile), architecture map of actual service roles. |
| `/ops/sagas/:id` | `GET /api/ops/sagas/{id}`, `GET /api/ops/events?orderId={id}&page=&pageSize=`, `POST /api/ops/sagas/{id}/retry` | Saga fields above; Events `items[].{orderId, sequence, type, createdAt, correlationId, eventId, reason}`; Retry `{orderId, version}` | Step progression bar (actual 4-stage flow + compensation branch), deadline, `awaitingRelease` / `awaitingRefund` flags, copyable IDs, interactive event timeline, version-guarded compensation retry form. |
| `/ops/events` | `GET /api/ops/events?orderId=&page=&pageSize=` | `page`, `pageSize`, `totalCount`, `items[].{orderId, sequence, type, createdAt, correlationId, eventId, reason}` | Exact GUID correlation filter, real `totalCount`, event stream list/table with animated detail inspector panel. |
| `/ops/services` | `GET /api/ops/services` | Array of `{service: 'Catalog'\|'Orders'\|'Inventory'\|'Payment', status: 'Ready'\|'Unavailable', observedAt}` | Real ready-service ratio (`N / 4`), per-service readiness cards with observed timestamps, stale-observation notice on refetch error/pause. |
| `/ops/catalog` | `GET /api/ops/catalog/products?search=&page=&pageSize=`, `POST /api/ops/catalog/products`, `PUT /api/ops/catalog/products/{id}` | `page`, `pageSize`, `totalCount`, `items[].{id, sku, name, description, priceMinor, currency:'AZN', isActive, version, createdAt, updatedAt}` | Real `totalCount` + active/inactive page counts, searchable table (stacked mobile rows), version-aware side editor with 409 conflict review. |
| `/ops/inventory` | `GET /api/ops/inventory?page=&pageSize=`, `POST /api/ops/inventory/adjust` | `page`, `pageSize`, `totalCount`, `items[].{productId, availableQty, reservedQty, version}` | Real `totalCount` + current-page available/reserved totals (BigInt safe), table (stacked mobile rows), stock initializer & adjustment editor with confirmation modal and 409 conflict review. |

**Excluded by Design (Never Invented):** Saga age timers, throughput/RPS, latency ms, uptime %, delivery attempt history, raw broker payloads, and OTLP trace-viewer URLs.

---

## 3. Brand Direction — "Mesh Weave & Signal Nodes"

Derived directly from CommerceMesh's distributed checkout architecture:
- **Visual Motif:** Interlocking isometric cube mark (`mark.svg`), crisp 1px architectural grid lines, subtle node-and-edge diagrams, hairline structural dividers, and monospaced tabular telemetry metadata (`JetBrains Mono`).
- **Dual-Surface Polarity:**
  - **Storefront (Light):** Warm Ivory `#F8FCEF` canvas, crisp White `#FFFFFF` cards, Deep Forest `#123824` primary ink, Emerald Forest `#245D39` primary actions, Pistachio `#B9F58B` reserved strictly for dark-surface accents/badges (never light text on Ivory — programmatically enforced).
  - **Operator Console (Dark Forest):** Obsidian Green `#071A12` canvas, Deep Forest `#123824` elevated panels, `#0B2419` sidebar, Ivory `#F8FCEF` primary ink, Pistachio `#B9F58B` high-contrast interactive accents (`>10:1` on Obsidian).
- **Non-Green Status System:** Distinct hues decoupled from the green brand palette, programmatically tested for WCAG AA (`>=4.5:1` text, `>=3:1` UI):
  - **Success:** Deep Cyan-Teal `#0C5E6B` (light) / `#67E8F9` (dark)
  - **Info / Active:** Cobalt `#1D4ED8` (light) / `#93C5FD` (dark)
  - **Warning / Compensating:** Deep Amber `#92400E` (light) / `#FCD34D` (dark)
  - **Danger / Failed:** Crimson `#B42318` (light) / `#FDA29B` (dark)
- **Anti-Clutter Rules:** Zero heavy glassmorphism (`backdrop-filter` blur stacks), zero decorative fake charts replacing tables, zero stock photography, zero unmotivated bounce/spin animations.

---

## 4. Typography Plan

- **Display / Headings:** Self-hosted variable **`Inter`** / **`Plus Jakarta Sans`** or **`Bricolage Grotesque`** (selected only after verifying actual `.woff2` `U+018F` (`Ə`) and `U+0259` (`ə`) glyph coverage alongside `I ı İ i Ö Ü Ç Ş Ğ`).
- **Body UI:** Self-hosted variable **`Inter`** (`@fontsource-variable/inter`, OFL-1.1) — verified full Latin Extended-A/B coverage including Azerbaijani `Ə/ə`, tabular numerals.
- **Technical / Telemetry:** Self-hosted variable **`JetBrains Mono`** (`@fontsource-variable/jetbrains-mono`, OFL-1.1) for SKUs, order/correlation GUIDs, event types, versions, and prices.
- **Loading:** `font-display: swap`, preloaded critical Latin subset `.woff2` in `index.html`, `<html lang="en|az">` updated dynamically so CSS `text-transform: uppercase` maps dotted/dotless `İ`/`ı` accurately in `az`.

---

## 5. i18n Architecture Plan (M1)

- **Stack:** `i18next` + `react-i18next` (both MIT).
- **Locale Rules:** Default `en`; supported `en`, `az`; **no browser auto-detection**. Choice persisted in `localStorage` under `commercemesh.locale`; `<html lang>` synced immediately.
- **Bundle-Safe Namespaces:**
  - `common` (`en`) + `storefront` (`en`) bundled for fast English storefront startup.
  - `az` resources (`common`, `storefront`, `operator`) loaded via dynamic `import()` ONLY when `az` is active.
  - `operator` namespace (`en`/`az`) loaded lazily ONLY when entering the lazy `AppLayout` operator chunk.
- **Pseudo-Locale Stress Mode:** Enabled via `?pseudo=1` or `localStorage.setItem('commercemesh.pseudo', '1')` (plus unit test helper), expanding translated strings by ~40% with accented delimiters to verify zero overflow/clipping.
- **Contract Safety:** Backend enums/event types/statuses remain untranslated wire codes mapped via lookup keys with raw fallback. Backend product names/descriptions remain untouched. `errorMessage()` maps strictly by `error.code` and `error.status` (never parsing backend English `serverTitle` strings).
- **Formatting:** All numbers, AZN currency amounts, and dates use `Intl.NumberFormat` / `Intl.DateTimeFormat` with active locale (`en-US` / `az-AZ`) while keeping `AZN` as the business currency; displayed text sorting uses `Intl.Collator`.
- **Automated Guards:** Unit test suite verifies (a) 100% key parity across `en` and `az` for all 3 namespaces with zero empty strings, and (b) AST/regex static guard catching hardcoded JSX user-visible strings across `Client/src/`.

---

## 6. Motion & GSAP Plan (M5)

- **Shared Tokens (`Client/src/lib/motion.ts`):** Centralized durations (`fast: 0.14s`, `base: 0.22s`, `emphasis: 0.36s`), easings (`standard: [0.22, 1, 0.36, 1]`, `exit: [0.4, 0, 1, 1]`), and stagger (`0.04s`). Zero ad-hoc durations in components.
- **Library Ownership:**
  - **Motion (`LazyMotion` + `domAnimation`):** Route presence, modal/drawer entrances, product card hover/add-to-cart feedback, filter/panel reveals, checkout & saga status badge transitions.
  - **GSAP + ScrollTrigger:** Dynamically imported (`import('gsap')` + `import('gsap/ScrollTrigger')`) **exclusively** inside the lazy `HomePage` chunk for the 4-stage distributed checkout storytelling timeline, ONLY when `!prefersReducedMotion` and the storytelling container nears the viewport. Cleaned up via `ctx.revert()` + `ScrollTrigger.getAll().forEach(t => t.kill())` on unmount.
  - **Lenis Decision: REJECTED.** Native scroll preserves keyboard navigation, `#anchor` scrolling, focus-visible scroll-margin behavior, reduced-motion fidelity, and zero added JS weight.
- **GPU-Only Properties:** Only `transform` and `opacity` animated; zero layout-shifting properties.

---

## 7. Risk List & Mitigations

| Risk | Mitigation |
| --- | --- |
| Azerbaijani `Ə`/`ə` missing from display font | Inspect actual `@fontsource-variable` CSS `unicode-range` & font cmap before adopting; visually verify in `az` Chromium screenshots. |
| Initial storefront JS exceeding `baseline + 15 KB` gzip | Keep `operator` namespace inside lazy `AppLayout`, lazy-load `az` JSONs, dynamically import GSAP inside `HomePage` only on scroll when motion allowed, keep Rolldown chunk groups tight, and verify with automated bundle test. |
| Existing 11 E2E tests breaking on Azerbaijani-only selectors | Update E2E fixtures/tests to use stable role/test-id selectors and test BOTH `en` (new default) and `az` explicitly without weakening a single behavioral assertion. |
| WCAG AA contrast regressions on Pistachio / dark surfaces | Programmatic contrast ratio test (`contrast.test.ts`) checking every defined text/surface & UI-component pair against 4.5:1 / 3.0:1, plus axe-core WCAG 2.0/2.1 A/AA in both `en` and `az`. |
| GSAP ScrollTrigger leaks across route changes | Wrap in `gsap.context()`, revert & kill on unmount, and assert `ScrollTrigger.getAll().length === 0` after navigating away from `/` in Playwright. |
