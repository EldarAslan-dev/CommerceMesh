# Phase 06 mobile verification

## Baseline before implementation

Chromium touch emulation used the production build of the working tree, including all eight product photos, and the existing demo gateway on port 5081. The baseline exercise visited all customer and operator screens in English and Azerbaijani, including actual successful and declined checkouts. At 390 × 844 the storefront header measured 177 CSS px and the catalog used one 362 px column, making the catalog page 4,570 px tall. Home measured 3,719 px in English and 4,389 px in Azerbaijani. The product preview followed four vertically stacked saga cards. Login and registration both placed the identity panel before the form. The existing cart and checkout summaries were sticky, and checkout progress consumed three full-width rows.

The operator already had mobile saga, catalog and stock cards. The five saga KPI cards required three rows, and the event inspector followed the entire paginated list. The baseline found no page overflow across the sampled sizes and no automated axe A/AA failures in the settled views. Those results guide the changes below.

| Acceptance ID | Work |
| --- | --- |
| M06-01 | layout and dialog components, mobile navigation, focus and safe areas |
| M06-02 | Home and customer styles, mobile story and photo discovery |
| M06-03 | Catalog, product cards and photo sizing, product selection and sorting |
| M06-04 | Cart, checkout, authentication and order layouts |
| M06-05 | Operator shell, mobile cards, event inspector and technical details |
| M06-06 | Playwright, before/after captures, Lighthouse and regression evidence |

The browser shell owns the navigation and overlays. Feature pages own their layouts and reuse the existing query hooks and cart store. The API remains the gateway contract in `docs/frontend-contract.md`. The original checkout request and idempotency key must survive an ambiguous submission. Operator version checks and role guards remain in the existing mutation and routing paths. This phase needs no new application dependencies.

## Mobile changes

- The compact storefront header and customer dock fit the 320 px layout. The dock is available on browsing, cart and order screens. The account sheet provides language switching and role-appropriate links. The dock respects safe-area padding and steps aside when the visual viewport contracts for the keyboard.
- Home brings the catalog preview ahead of the service story on phones. Its service diagram and sequential story have short, reduced-motion-aware effects. Touch sessions skip GSAP. The desktop home retains its existing scroll animation.
- Catalog displays two columns from 351 px and one below it. Search uses the existing API, and the price control sorts the current results page. The detail sheet uses the corresponding live product record and existing photography. Quantity feedback and the cart count share the same store.
- Cart reflows line totals and touch controls around larger thumbnails. Checkout uses a short progress strip and puts its summary and submit button in normal page flow on phones. Sign-in and registration begin with the form. Order history and tracking keep amounts, milestones and product lines readable at narrow widths.
- The operator console keeps the Dark Forest theme. Its mobile KPI grid, cards and editors fit the available width. Event details open in a sheet with copyable identifiers and an existing saga link. Saga detail includes a direct Event Explorer action and expandable identifiers.

## Preview and screenshots

The production preview is **http://127.0.0.1:5174/**. It proxies `/api` to the existing eight-product demo gateway at `http://127.0.0.1:5081`. From `Client`, the preview command is `$env:COMMERCEMESH_GATEWAY_URL='http://127.0.0.1:5081'; npm.cmd run preview -- --strictPort --port 5174`.

Mobile screenshots use a 390 × 844 CSS viewport at 2× DPR, giving 780 × 1688 PNGs. Shopping and operator captures use synthetic accounts, real sandbox checkouts and the resulting live saga, event and health records. Record IDs, timestamps and dashboard counts can differ between captures.

| Demo view | Published evidence |
| --- | --- |
| Home | [Before](../assets/screenshots/mobile-first/before/en-home.png) · [Mobile home](../assets/screenshots/mobile-first/after/en-home.png) |
| Catalog | [Before](../assets/screenshots/mobile-first/before/en-catalog.png) · [English catalog](../assets/screenshots/mobile-first/after/en-catalog.png) · [Azerbaijani catalog](../assets/screenshots/mobile-first/after/az-catalog.png) · [Product sheet](../assets/screenshots/mobile-first/after/en-product-selection.png) |
| Purchase flow | [Cart](../assets/screenshots/mobile-first/after/en-cart.png) · [Sandbox checkout](../assets/screenshots/mobile-first/after/en-checkout-payment.png) · [Confirmed order](../assets/screenshots/mobile-first/after/en-order-confirmed.png) |
| Operator controls | [Azerbaijani dashboard](../assets/screenshots/mobile-first/after/az-operator-dashboard.png) · [Compensated saga](../assets/screenshots/mobile-first/after/en-saga-compensated.png) · [Event inspector](../assets/screenshots/mobile-first/after/en-event-details.png) · [Service readiness](../assets/screenshots/mobile-first/after/en-services.png) |
| Desktop | [Home](../assets/screenshots/mobile-first/after/desktop-home.png) · [Catalog](../assets/screenshots/mobile-first/after/desktop-catalog.png) |

## Mobile Lighthouse comparison

Lighthouse 13.8.0 ran each route once per build on Windows with headless Chrome 158 and the same live demo gateway. Both builds used Vite Preview on loopback, a fresh browser session, the 412 × 823 Lighthouse mobile profile at DPR 1.75, and simulated throttling at 150 ms RTT, 1,638.4 Kbps and 4× CPU slowdown. The baseline preview was rebuilt from the pre-edit source and photography snapshot for the retained measurements. These are local lab measurements, with one sample per route and build. [Recorded metrics and settings](phase06-lighthouse.json)

| Route | Performance before → after | Accessibility before → after | LCP before → after | CLS before → after | TBT before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 100 → 99 | 100 → 100 | 0.763 s → 0.763 s | 0.0002 → 0.0080 | 21.5 ms → 115.5 ms |
| Catalog | 97 → 98 | 100 → 100 | 2.566 s → 2.490 s | 0.0152 → 0.0218 | 44.5 ms → 31.5 ms |

Final LCP and CLS met the 2.5 s and 0.1 lab targets on both routes. Lighthouse recorded 84,726 → 17,460 bytes of product photography on Home and 176,570 → 96,038 bytes on Catalog during the measured navigations. The catalog requested eight smaller variants in the final run and seven larger variants in the baseline. JavaScript transfer increased by 1,831 B and CSS by 1,504 B on each route. Home's Total Blocking Time increased in the final sample.

## Responsive and workflow coverage

The viewport matrix uses 320 × 568, 360 × 800, 375 × 812, 390 × 844, 393 × 852, 412 × 915, 430 × 932, 768 × 1024, 1024 × 768, 1440 × 900, 1920 × 1080 and 844 × 390 landscape. The cross-engine sample uses 320 × 568, 390 × 844, 844 × 390 and 1440 × 900.

The 17 settled states per language include Home, Catalog, Cart, Checkout, Login, Registration, Orders, Confirmed Order, Forbidden, Not Found, Saga Overview, Confirmed Saga, Compensated Saga, Event Explorer, Service Health, Catalog Management and Inventory Management. Product details and the event inspector are checked separately as overlays.

The audit's first WebKit run found a native sort control extending beyond the 320 px catalog. The control now constrains its native select within the 46 px target. The first Firefox run exposed a 2 px overflow on one order record at 320 px. Order headings now constrain their width and wrap long identifiers. The checkout summary was also moved out of its sticky layer after visual inspection showed it covering a payment option while scrolling.

| Engine | Route and viewport checks | Horizontal overflows | Axe checks at 390 px | Axe violations |
| --- | ---: | ---: | ---: | ---: |
| Chromium | 408 | 0 | 38 | 0 |
| WebKit | 136 | 0 | 38 | 0 |
| Firefox | 136 | 0 | 38 | 0 |

Axe used its WCAG 2.0 and 2.1 A/AA tags and its WCAG 2.2 AA tag. Playwright separately covered dialog dismissal and focus restoration, >=44 px storefront controls, reduced motion, bilingual navigation, catalog sorting and product selection, quantity and removal, the live checkout and order detail flow, and operator editor access. Browser-level checks used touch emulation in Chromium and WebKit and responsive viewport emulation in Firefox. [Route-by-route evidence](phase06-viewports.json)

The archived 1440 × 900 Home and Catalog PNGs matched their baseline captures byte for byte. A separate desktop comparison covered nine views in each language at both 1440 × 900 and 1920 × 1080. All 36 matched after the Azerbaijani 1920 px catalog and inventory screens were recaptured with their data and fonts settled. Live timestamps were masked in that comparison. The original audit captured 38 before and 44 after PNGs. The public repository contains a representative selection. [Desktop Home baseline](../assets/screenshots/mobile-first/before/desktop-home.png) · [Desktop Catalog final](../assets/screenshots/mobile-first/after/desktop-catalog.png)

## Commands and limitations

| Command | Result |
| --- | --- |
| Offline `npm ci` using copies of the package manifest and lockfile in a clean staging directory | PASS · 279 installed, zero vulnerabilities reported |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` from `Client` | PASS |
| `npm.cmd run test` from `Client` | PASS · 14 Vitest tests |
| `npm.cmd run test:e2e` with `COMMERCEMESH_E2E_ENV_FILE=../.env.commercemesh-verification` and `COMMERCEMESH_E2E_COMPOSE_PROJECT=commercemesh-finalcheck` from `Client` | PASS · 17 live Chromium tests |
| Playwright viewport and axe audit in Chromium, WebKit, and Firefox against the demo preview | PASS · see the route-by-route evidence |
| `npx.cmd --yes lighthouse@13.8.0 <url> --only-categories=performance,accessibility --output=json --output-path=<report> --chrome-flags="--headless=new --disable-gpu" --quiet` | PASS · Home and Catalog met the documented mobile lab budgets |
| `git -c core.safecrlf=false diff --check` | PASS |

Physical smartphones, real virtual keyboards, hardware safe-area behavior and field performance were outside the verification environment. Catalog sorting is page-scoped, and the storefront has no live stock count endpoint. Azerbaijani localizes the interface, while product names and descriptions are the original catalog records. Lighthouse samples desktop-hosted emulation and automated accessibility checks cover the rules they can evaluate.
