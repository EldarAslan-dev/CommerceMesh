# Phase 01 backend verification

Verified on 2026-12-10 with .NET SDK 10.0.302, Docker Desktop engine 29.7.2, PostgreSQL 16.14 Alpine and RabbitMQ 4.2.5. The xUnit fixture launches real ASP.NET Core processes on the host runtime 10.0.15 and a gateway against four independently migrated PostgreSQL containers and RabbitMQ. A local OTLP collector receives trace exports. The separate Compose smoke run uses ASP.NET Core 10.0.16 images and publishes only the gateway on loopback.

## Commands and results

| Command | Result |
| --- | --- |
| `dotnet restore CommerceMesh.slnx --locked-mode` | PASS, all eight projects, NuGet audit reported no warnings |
| `dotnet build CommerceMesh.slnx --no-restore` | PASS, 0 warnings and 0 errors |
| `$env:COMMERCEMESH_INTEGRATION = '1'; $env:DOTNET_CLI_UI_LANGUAGE = 'en-US'; dotnet test CommerceMesh.slnx --no-build --logger 'console;verbosity=detailed'` | PASS, unit 8 passed and integration 12 passed, 0 failed, 0 skipped |
| `dotnet tool restore` | PASS, EF Core CLI 10.0.10 |
| `dotnet ef migrations has-pending-model-changes --project Services/<service> --no-build` | PASS for Catalog, Orders, Inventory and PaymentSandbox |
| `dotnet ef migrations script --idempotent --project Services/<service> --no-build` | PASS for all four, inspected generated table, index and check constraint statements |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck config --quiet` | PASS, configuration validated without echoing secret values |
| `docker compose --progress plain --env-file .env.commercemesh-verification -p commercemesh-finalcheck build` | PASS, five Linux images |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck up -d --wait catalog-db orders-db inventory-db payment-db rabbitmq` | PASS, five infrastructure containers healthy |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck exec -T rabbitmq sh /etc/rabbitmq/configure-commercemesh.sh` | PASS, quorum dead-letter policy installed |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck run --rm <service> --migrate [--seed]` | PASS for all four fresh databases, with seed for Catalog, Orders and Inventory |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck run --rm <service> --migrate` | PASS on rerun, all four databases already up to date |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck up -d --wait` | PASS, five applications started and gateway readiness returned 200 |

The four applied migration IDs were `20261210154243_InitialCatalog`, `20261210154244_InitialOrders`, `20261210154242_InitialInventory`, and `20261210154243_InitialPaymentSandbox`. The empty-database run logged the missing history table during EF's initial probe and then applied the migrations successfully. The optional GSS library warning was addressed in Compose by explicitly disabling GSS for its password-authenticated local database connections. [Npgsql connection parameters](https://www.npgsql.org/doc/connection-string-parameters.html)

## Acceptance results

| ID | Result | Verified behavior |
| --- | --- | --- |
| CM-01 | PASS | Insufficient stock produced Failed with zero sandbox payment attempts. |
| CM-02 | PASS | Decline produced a release acknowledgement before Failed. Available stock returned to 2 and reserved stock to 0. |
| CM-03 | PASS | With Inventory stopped after the charge, the order stayed Paid. The order reached Confirmed after the commit acknowledgement. |
| CM-04 | PASS | Duplicate checkout, reserve, charge, and event deliveries produced one effect. Conflicting checkout key reuse returned 409. |
| CM-05 | PASS | RabbitMQ stop and start plus Orders process restart preserved the pending outbox event ID. Maintenance replay kept original inbox and outbox IDs, left an already processed consumer delivery in the dead-letter queue, and caused no second stock effect. |
| CM-06 | PASS | Three step retries, timeout, late payment success, outstanding release/refund acknowledgements, and Operator retry version guards were verified. A commit received out of order was reconciled and stock was restored once. A malformed early outcome went to the dead-letter queue while valid checkout continued. |
| CM-07 | PASS | Two Inventory workers waited on the same PostgreSQL row for the last unit. One checkout won, and balances stayed nonnegative. |
| CM-08 | PASS | Verified anonymous, wrong-role, other-owner, and private-route boundaries. Four separate database owners had no superuser privilege. Only the gateway published a Compose host port. |
| CM-09 | PASS | OTLP received trace `7280ef3dda77ac16b7df95d985a7a51e` from Catalog, Orders, Inventory and PaymentSandbox. |

## Gateway smoke evidence

At `http://localhost:5080`, readiness, eight seeded products, register and login, Operator diagnostics, Scalar, and Orders OpenAPI passed. Anonymous service diagnostics returned 401, Customer access returned 403, and an internal path through the gateway returned 404. Only `127.0.0.1:5080` was published. The smoke stopped the PaymentSandbox container, observed an in-flight order at StockReserved, restarted PaymentSandbox, and observed Confirmed. Reproduce the HTTP calls with [api.http](api.http) and use `docker compose stop payment` / `docker compose start payment` for the isolated recovery exercise.

| Flow | Order ID | Gateway observation |
| --- | --- | --- |
| Success | `b9fda561-4d00-4773-9fa4-e1330ef9327e` | Pending → Confirmed, with ReservationCommitted |
| Decline | `7eee9666-d491-4d33-82e1-5d133b112445` | Pending → Failed, with PaymentFailed and ReservationReleased |
| Restart recovery | `8a51aada-f7d8-440e-ad22-d055cedb0247` | Pending → StockReserved during outage → Confirmed after restart |

[Browser screenshot of the captured gateway responses](evidence/gateway-checkout-smoke.png)

## Security and concurrency review

The initial integration run exposed an authentication request binding defect. Positional request DTOs now validate through their constructor parameters. Review found a deferred-event failure mode. Saga outcomes are validated before being deferred, and invalid persisted outcomes can be recorded and removed without rolling back valid transitions. Quorum dead-letter transfer and confirmed replay were added, gateway Production requests require HTTPS, and gateway IP throttles are separate from the Orders account throttle. [RabbitMQ quorum queue dead-lettering](https://www.rabbitmq.com/docs/quorum-queues#dead-lettering)

The final review checked exact gateway method/path allowlists, downstream JWT claim checks, private service credentials, independent non-superuser database owners, transaction-scoped order locks, deterministic stock row locking, compensation fences and unique event/business keys. Sandbox auth and the broker are local demo infrastructure. Production certificates, multiple gateway replicas, an external identity provider, and a multi-node RabbitMQ failover exercise were outside this phase. Integration tests require explicit Docker opt-in.

The first sandboxed Docker and restore attempts were blocked by local access restrictions. Both succeeded outside the sandbox. An initial integration run returned HTTP 500 on login/register, and the suite passed after the request binding fix. The combined final run above is the completion evidence. The isolated Compose verification stack was stopped with its named volumes retained.

# Phase 02 frontend verification

The client exercises the Phase 01 gateway and all four services. Verification used Node 24.18.0, npm 11.16.0, .NET SDK 10.0.302, Docker Desktop 29.7.2, and Playwright Chromium 149. The production client build ran through Vite Preview on loopback. Its `/api` proxy used the isolated Compose project `commercemesh-finalcheck` on port 5080 and synthetic test accounts.

## Executed commands

| Command | Result |
| --- | --- |
| `npm ci` | PASS, 279 packages audited, 0 vulnerabilities reported |
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run test` | PASS, 6 tests |
| `npm run build` | PASS. Vite reports a 594.38 kB minified main chunk, 189.02 kB gzip, above its default warning threshold. |
| `npm run test:e2e` | PASS, 9 Chromium tests, 0 failed or skipped |
| `dotnet build CommerceMesh.slnx --no-restore` | PASS, 0 warnings, 0 errors |
| `$env:COMMERCEMESH_INTEGRATION='1'; $env:DOTNET_CLI_UI_LANGUAGE='en-US'; dotnet test CommerceMesh.slnx --no-build --logger 'console;verbosity=detailed'` | PASS, 8 unit and 12 integration tests |

The Playwright command ran from `Client/` with `COMMERCEMESH_E2E_ENV_FILE=../.env.commercemesh-verification`, `COMMERCEMESH_E2E_COMPOSE_PROJECT=commercemesh-finalcheck`, and `COMMERCEMESH_CAPTURE=1`.

## Acceptance and test coverage

| ID | Deliverable and evidence |
| --- | --- |
| P02-01 | [Route and HTTP contract](frontend-contract.md) reviewed against the running gateway and Phase 01 projections. |
| P02-02 | React/TypeScript application, shared Pistachio/Forest tokens, original SVG brand assets, layouts, routing and reusable feedback components. |
| P02-03 | Gateway transport, profile-derived role navigation, in-memory bearer and expiry, isolated query state, validated redirects, and lossless int64 wire values. Tested role denial, other-owner 404, logout, and storage isolation. |
| P02-04 | Catalog/search, local cart, checkout, customer history, and status/timeline. Real success, insufficient stock, decline, and lost-response replay. The repeated identical checkout returned the same order ID and a changed body under that key returned 409. |
| P02-05 | Saga list/detail, correlation-filtered event explorer, readiness and compensation retry. The browser observed payment unavailability, StockReserved, and eventual confirmation after restart. The compensation test held Inventory offline, accepted an Operator retry with 202, and stayed Compensating until release. |
| P02-06 | Created and deactivated a product, initialized stock with version 0, and adjusted it after a confirmation. Parallel real writes caused catalog and stock version conflicts. The operator reviewed current versions before resubmitting. |
| P02-07 | Locked install, lint, strict typecheck, unit/DOM tests, build, live Chromium workflows, viewport and accessibility checks, rendered review, and screenshot evidence. |

The browser suite processes real gateway results. The connectivity tests interrupt a browser request or lose an accepted response after forwarding it to the gateway. The restart tests stop and start real containers in an explicitly named isolated project. Phase 01 backend tests establish zero payment attempts after stock rejection, inventory commit before confirmation, compensation fences and late-success refund, outbox/inbox replay, last-unit contention, ownership and database isolation, and four-service OTLP tracing.

## Design and screenshots

The semantic CSS tokens in [tokens.css](../Client/src/styles/tokens.css) map Deep Forest, Forest Green, Natural Green, Pistachio, Soft Pistachio, and Ivory Green to light storefront and dark operator roles. Operational success, warning and failure pair colors with icons and labels. The operator diagram documents actual service roles. Event data stays limited to persisted Orders metadata.

Chromium viewport checks cover 360, 390, 768, 1440, and 1920px. Desktop and mobile axe scans use WCAG 2.0/2.1 A and AA tags. Keyboard checks cover the skip link and operator drawer opening, Escape closing, and focus return. A separate Chromium check observed effective reduced motion, zero console or page errors, and three successful API responses on catalog, sign-in and health. The rendered review led to tighter mobile summaries and service rows, contained table scrolling, saga cards, accessible link labels, and clearer numeric dates. Screenshot files contain synthetic catalog/checkout data served by the actual backend and omit credentials and tokens.

| Verified screen | 1440×900 desktop | 390×844 mobile |
| --- | --- | --- |
| Storefront | [Desktop](assets/screenshots/storefront-desktop.png) | [Mobile](assets/screenshots/storefront-mobile.png) |
| Checkout | [Desktop](assets/screenshots/checkout-desktop.png) | [Mobile](assets/screenshots/checkout-mobile.png) |
| Order tracking | [Desktop](assets/screenshots/order-tracking-desktop.png) | [Mobile](assets/screenshots/order-tracking-mobile.png) |
| Operator dashboard | [Desktop](assets/screenshots/operator-dashboard-desktop.png) | [Mobile](assets/screenshots/operator-dashboard-mobile.png) |
| Saga detail | [Desktop](assets/screenshots/saga-detail-desktop.png) | [Mobile](assets/screenshots/saga-detail-mobile.png) |
| Event explorer | [Desktop](assets/screenshots/event-explorer-desktop.png) | [Mobile](assets/screenshots/event-explorer-mobile.png) |
| Service health | [Desktop](assets/screenshots/service-health-desktop.png) | [Mobile](assets/screenshots/service-health-mobile.png) |

Additional flow evidence includes [decline and release](assets/screenshots/order-decline-desktop.png), [restart in progress](assets/screenshots/restart-in-progress-desktop.png), and [order recovered](assets/screenshots/restart-recovered-desktop.png).

## Reproduce locally

From the repository root, create `.env` from `.env.example` if needed, then configure local secrets and a synthetic Operator using [the backend startup instructions](architecture.md#start-locally). On a fresh Compose project, run:

```powershell
docker compose up -d --wait catalog-db orders-db inventory-db payment-db rabbitmq
docker compose exec -T rabbitmq sh /etc/rabbitmq/configure-commercemesh.sh
docker compose build
docker compose run --rm catalog --migrate --seed
docker compose run --rm orders --migrate --seed
docker compose run --rm inventory --migrate --seed
docker compose run --rm payment --migrate
docker compose up -d --wait
Invoke-RestMethod http://127.0.0.1:5080/health/ready
Set-Location Client
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Register a Customer or sign in with the seeded Operator. For browser verification, install Chromium with `npx playwright install chromium`, build with `npm run build`, and run `npm run test:e2e` from `Client/`. Set `COMMERCEMESH_E2E_ENV_FILE` to the local Compose environment file. To include the two service recovery cases, also set `COMMERCEMESH_E2E_COMPOSE_PROJECT` to the isolated running Compose project. Use `COMMERCEMESH_CAPTURE=1` to update evidence. Browser tests write synthetic entities into the selected database and consume seeded stock, so they are run on a local verification project.

The approved API supplies an order correlation ID, durable timeline records, operator versions, and readiness observations. Phase 02 excludes raw transport payloads and delivery history, trace-viewer links, saga age, service uptime, and direct operator stock/product reads.

## Post-Phase 02 full-stack audit

### Production bundle

The baseline build reproduced the Vite warning. The Rolldown output module inventory showed React, React Router, validation, HTTP, forms and query dependencies in the initial chunk. In Chromium, an anonymous direct visit to `/ops/sagas` fetched saga modules during the sign-in redirect.

| JavaScript measure, kB | Before minified / gzip | After minified / gzip |
| --- | ---: | ---: |
| Vite entry chunk | 594.38 / 189.02 | 135.37 / 40.00 |
| Largest Vite chunk | 594.38 / 189.02 | 311.09 / 98.32 |
| Cold Chromium storefront | 691.79 / 223.32 | 641.97 / 208.88 |
| Cold Chromium sign-in | 594.39 / 187.15 | 580.53 / 185.60 |
| Cold anonymous operator redirect | 611.27 / 194.54 | 580.53 / 185.60 |

The first two rows are Vite reporter figures. For the route rows, fresh Chromium contexts opened the production preview and recorded unique JavaScript resource URLs until the route displayed the catalog or the sign-in form. Raw bytes came from those emitted files. The gzip column sums Node gzip of each file. The route rows exclude CSS and API responses. Storefront JavaScript requests changed from seven to nine, sign-in from one to eight, and anonymous operator redirect from twelve to eight. The storefront used 14.44 kB less JavaScript when gzipped. The final build passed at the default Vite chunk threshold.

Account forms, cart, orders and operator pages load on demand. Auth and role checks run before initiating protected imports. Operator shell CSS loads with the shell. The entry uses a cacheable framework chunk and a single icon chunk. A slow import retains navigation with a loading state. A failed import shows a localized retry screen without module error details. [Vite production build options](https://vite.dev/guide/build.html) · [Rolldown chunking](https://rolldown.rs/in-depth/manual-code-splitting)

### Rendered quality, security and hygiene

- Reviewed the storefront, accounts, cart, checkout, orders, all operator screens and representative loading, empty, error, forbidden, and success states in Chromium at 360, 390, 768, 1440 and 1920px. Axe A/AA ran at 390 and 1440 on the audited states. Confirmed the six palette values remain centralized. A compact checkout summary leaves both mobile payment choices visible. Password controls preserve the field border and focus indicator. Narrow operator tables identify horizontal scrolling. Verified focus moves to the catalog and stock editors, and returns to the stock confirmation trigger on Escape. Standardized the Azerbaijani saga navigation and sandbox payment terminology. Refreshed the Phase 02 screenshot set from the running stack.
- Reviewed JWT signing, expiry, role and ownership checks, gateway route allowlisting, environment-backed secrets, in-memory bearer handling, per-user query keys, request cancellation and cache cleanup. The client keeps an unresolved checkout attempt scoped to its original customer, and the server still enforces the checkout key and compensation invariants. Failure paths, wrong-role and other-owner access, replay, restart, and version conflicts passed regression coverage. Backend API contracts and the five deferred extensions remain at the approved baseline.
- npm and NuGet reported zero known vulnerable packages in the locked graphs against the configured advisory sources. This is a package advisory check. Container operating-system layers and cross-browser rendering were outside the audit.
- Checked publication-eligible text and emitted JavaScript/CSS for common credential signatures and exact matches to the local verification secrets. No matches were found and no secret values were printed. `git check-ignore` confirmed local environment files, build output, dependencies, Playwright reports/auth/browser files, logs, SQLite files and database journals are excluded. Required migrations, package locks and screenshot evidence remain eligible. Compose configuration validated quietly. Database records and Docker volumes were retained.

### Audit commands

| Command | Result |
| --- | --- |
| `npm ci`, `npm run lint`, `npm run typecheck` | PASS |
| `npm run test` | PASS, 6 tests |
| `npm run build` | PASS, no Vite size warning |
| `npm run test:e2e` | PASS, 11 live Chromium tests, 0 failed or skipped |
| `npm audit --json` | PASS, 0 known vulnerabilities |
| `dotnet restore CommerceMesh.slnx --locked-mode -p:NuGetAudit=true -p:NuGetAuditMode=all` | PASS |
| `dotnet list CommerceMesh.slnx package --vulnerable --include-transitive` | PASS, 0 known vulnerable packages across eight projects |
| `dotnet build CommerceMesh.slnx --no-restore` | PASS, 0 warnings and 0 errors |
| `$env:COMMERCEMESH_INTEGRATION='1'; $env:DOTNET_CLI_UI_LANGUAGE='en-US'; dotnet test CommerceMesh.slnx --no-build --logger 'console;verbosity=detailed'` | PASS, 8 unit and 12 integration tests |
| `docker compose --env-file .env.commercemesh-verification -p commercemesh-finalcheck config --quiet` | PASS |

The live run used the same isolated Compose and screenshot environment flags recorded above. Playwright printed a non-blocking Node color-environment message about `NO_COLOR` and `FORCE_COLOR`.

# Phase 03 documentation and publication-readiness verification

Completed on 2026-12-11 in approved **documentation-only** mode. No backend, frontend, contract, migration, Compose, or test source files were modified, and no Git commits or pushes were executed. All runtime build, test (37/37), Playwright E2E, accessibility, bundle optimization (`594.38 kB` → `135.37 kB` entry / `189.02 kB` → `40.00 kB` gzip), and dependency audit results cited in `README.md` are sourced transparently from the recorded Phase 01, Phase 02, and Post-Phase 02 Codex verification baseline above (not re-executed in Phase 03).

## Newly executed Phase 03 checks

| Check | Result |
| --- | --- |
| SVG XML parse, `1200×320` dimensions, approved 6-color Pistachio palette (`#1B3B1A`, `#2E5D2C`, `#5B8F43`, `#8FCF6A`, `#C7E9A5`, `#F3FBE6`), zero `<script>`/external assets, static fallback animation-free (`docs/assets/banner.svg`, `docs/assets/banner-static.svg`) | PASS |
| Relative Markdown link & HTML asset path check across `README.md` and `docs/*.md` (65 relative targets) | PASS, 0 missing |
| `README.md` Table of Contents internal GitHub anchor check (11 anchors) and cross-doc anchor check (`docs/learning-notes.md#90-second-live-demo-script`) | PASS, 0 broken |
| Mermaid syntax & HTML-tag hygiene across 4 `README.md` diagrams (`flowchart LR`, `erDiagram`, `sequenceDiagram`, `stateDiagram-v2`) | PASS, 0 HTML tags |
| Verified screenshot inventory check (`docs/assets/screenshots/*.png`) | PASS, 17 PNG files intact (+ `docs/evidence/gateway-checkout-smoke.png`) |
| Secret & hygiene scan across all Phase 03 files against JWT signatures and local `.env.commercemesh-verification` values (without printing secrets) | PASS, 0 matches |
| `git check-ignore -v .env.commercemesh-verification` and `git status --short` review | PASS, local env excluded via `.gitignore:10:.env.*`; no source files modified |

## Phase 03 deliverables verified

- `P03-01`: `docs/assets/banner.svg` and `docs/assets/banner-static.svg` created in Pistachio Green palette reusing the original CommerceMesh mark.
- `P03-02` – `P03-04`: `README.md` authored in English with architecture/data/sequence/state Mermaid diagrams, role matrix, verified screenshots, local Windows setup, API summary, invariants, security/tradeoffs, transparent verification provenance, and 90-second demo walk-through.
- `P03-05`: `docs/learning-notes.md` authored with core invariant, tradeoff, `CM-06` timeout/late-payment recovery walkthrough, concrete future improvement, 5 codebase-grounded interview Q&As, and 90-second live demo script.
- `P03-06` – `P03-07`: Read-only documentation/hygiene checks passed; local progress tracking and `docs/verification.md` updated.

## Publication hygiene and Mermaid parser verification

- Excluded local AI workflow assets (`/.codex/`, `/prompts/`, `/standards/`, `/AGENTS.md`, `/START_HERE.md`, `/PROGRESS.md`) via `.gitignore` while retaining them locally on disk; removed the public `README.md` link to `PROGRESS.md`.
- Verified all 5 Mermaid diagrams (4 in `README.md`, 1 in `docs/data-model.md`) with official `mermaid@12.4.1` (`mermaid.parse` + `mermaid.render`, `securityLevel: 'strict'`) inside headless Chromium: 5/5 PASS.
- Rendered `docs/assets/banner.svg` and `docs/assets/banner-static.svg` in headless Chromium (`1200×320`) and visually confirmed clean Pistachio Green layout with zero clipping or overlap.
- Audited all 335 publication candidate files (`2.06 MB`), 64 public relative doc links (all resolving inside the candidate set), 317 candidate text files for secrets and private user paths (0 matches), `.config/dotnet-tools.json` preservation, and absence of any project `LICENSE` file or claim.



# Phase 04 premium UI/UX, motion, and bilingual frontend verification

Completed on 2026-12-11 as a **frontend-only** redesign starting from published commit `4ffefca36e4f3c731af2065d1372c912982098e9`. Zero backend source files, schemas, migrations, Compose definitions, or API contracts were modified; no Git commit or push was performed. Previously recorded Phase 01 backend verification (8 unit + 12 integration, `CM-01`–`CM-09`) remains intact above.

## Newly executed Phase 04 checks & measurements

| Check / Command | Result |
| --- | --- |
| M0 baseline capture (`docs/verification/phase04-baseline.md` & `.json`, 84 pre-redesign 6-width screenshots) | PASS — Cold JS `203.98 kB` gz; Mobile Home LCP `2593 ms` / CLS `0.1412`; Catalog LCP `2720 ms` / CLS `0.1412` |
| `npm audit --json` (in `Client/`, 286 packages after adding `i18next`, `react-i18next`, `gsap`, and 3 `@fontsource-variable/*` fonts) | PASS — 0 known vulnerabilities |
| `npm run lint` & `npm run typecheck` (in `Client/`) | PASS — 0 errors, 0 warnings |
| `npm run test` (in `Client/`) | PASS — 14 / 14 Vitest tests (6 component/auth/lossless + 4 WCAG AA contrast token + 4 i18n parity/AST/pseudo-locale) |
| `npm run build` (in `Client/`) | PASS — 1.22s, 0 chunk warnings; GSAP (`26.70 kB` + `17.03 kB` gz), `operator` locales, and `az` locales isolated in lazy chunks |
| Final bundle & Lighthouse mobile comparison (`docs/verification/phase04-final.md` & `.json`, 84 post-redesign 6-width screenshots) | PASS — Cold JS `204.22 kB` gz (`+0.24 kB` vs `+15.00 kB` budget, 0 GSAP/operator JS); Home Perf `100` / A11y `100` / LCP `752 ms` / CLS `0.0000` / TBT `42 ms`; Catalog Perf `99` / A11y `100` / LCP `756 ms` / CLS `0.0153` / TBT `95 ms`; 0 horizontal overflows across 14 routes × 6 widths |
| `npm run test:e2e` (`COMMERCEMESH_CAPTURE=1`, live `commercemesh-finalcheck` Compose) | PASS — 14 / 14 Chromium tests (1.6m, 0 failed, 0 skipped): EN/AZ switching & persistence, axe-core WCAG 2.0/2.1 A/AA (0 serious/critical), reduced-motion & ScrollTrigger cleanup (`length === 0`), +40% pseudo-locale, >=44px mobile targets, full checkout/compensation/outage/retry/concurrency workflows |
| Evolved SVG banners (`docs/assets/banner.svg`, `docs/assets/banner-static.svg`) | PASS — XML parse, 7-color Obsidian/Forest/Emerald/Jade/Pistachio/Ivory palette, zero script/external assets, Chromium visual render verified |

# Product photography verification

The eight products and their immutable IDs come from [CatalogSeeder.cs](../Services/Catalog/Persistence/Seed/CatalogSeeder.cs). [ProductImage.tsx](../Client/src/features/catalog/customer/ProductImage.tsx) uses those IDs on homepage previews, catalog cards, cart and checkout lines, and customer order details. The storefront has no quick-view surface. Products without a mapping use the existing mesh artwork on cards and the package icon in line items. Failed image loads use the same fallback.

## Asset mapping and provenance

The WebP files live in [Client/public/products](../Client/public/products/) as `<stem>-<width>.webp`. Each product has 160 × 120, 320 × 240, 640 × 480, 800 × 600, and 1280 × 960 versions. Line items use 160 px. The 1280 px versions are available for high-density displays and close-up footage.

| SKU | Seeded product | File stem | Generated subject |
| --- | --- | --- | --- |
| MESH-001 | Desk lamp | `mesh-001-desk-lamp` | Adjustable matte forest-green metal desk lamp, round base, articulated arm, downward shade |
| MESH-002 | Paper notebook | `mesh-002-paper-notebook` | Sage A5 notebook, partly open to reveal cream ruled paper |
| MESH-003 | Ceramic mug | `mesh-003-ceramic-mug` | Empty ivory and pale sage glazed mug with a rounded handle |
| MESH-004 | Canvas tote | `mesh-004-canvas-tote` | Ecru canvas tote with loop handles and a double-stitched reinforced base |
| MESH-005 | USB-C cable | `mesh-005-usb-c-cable` | Coiled forest-green braided cable with a visible USB-C connector at each end |
| MESH-006 | Laptop stand | `mesh-006-laptop-stand` | Foldable satin aluminum stand shown open, with dark rubber pads and feet |
| MESH-007 | Felt desk mat | `mesh-007-felt-desk-mat` | Flat graphite felt mat with rounded corners and visible felt fibers |
| MESH-008 | Water bottle | `mesh-008-water-bottle` | Reusable brushed stainless steel bottle with a muted sage screw cap |

All eight source images were generated individually with OpenAI's built-in ImageGen using text only. Each row gives the subject from that product's prompt. The shared prompt requested a horizontal 4:3 studio photograph, one centered product with safe margins, a slightly elevated three-quarter view, a 70 mm lens, realistic materials, a matte warm-ivory backdrop with a soft sage cast, soft lighting from the upper left, and gentle shadows. It excluded props, logos, text, graphics, borders, and watermarks. No retailer or stock photographs were used. Chromium scaled the generated PNGs and encoded the WebPs. The seeded descriptions guided the generated materials and shapes.

## Browser captures

The photography verification exercised all eight seeded products, including thumbnails across cart, checkout, and order detail. [Desktop catalog](assets/screenshots/product-photography/catalog-desktop.png) · [Azerbaijani mobile catalog](assets/screenshots/product-photography/catalog-az-mobile.png)

The captures use the production Vite build and the live catalog and order APIs. The showcase catalog used the clean eight-product demo gateway. Purchase verification used a synthetic account on the separate verification gateway.

## Performance and coverage

The previous storefront used inline vector artwork. The following cold-cache Chromium measurements show the additional encoded photo bytes once every image on the page was scrolled into view. The first viewport can load fewer images because the browser lazy-loads them.

| Viewport | Selected width | Four homepage previews | Eight catalog photos |
| --- | ---: | ---: | ---: |
| 1440 px desktop, DPR 1 | 320 px | 12,736 B | 31,234 B |
| 768 px tablet, DPR 1 | 640 px | 38,346 B | 93,902 B |
| 360–390 px mobile, DPR 2 | 800 px | 83,654 B | 182,914 B |

All 40 assets total 802,680 B on disk. The eight 160 px line-item images total 13,570 B. Adding the 800 px option reduced the measured DPR 2 mobile catalog payload by 62%. The card aspect ratio and intrinsic image dimensions reserve space before decoding. The observed cumulative layout-shift totals across the tested home and catalog views were 0–0.064, excluding shifts following user input. No horizontal overflow occurred at 360, 390, 768, or 1440 px in the photo checks. These are local Chromium measurements. No new Lighthouse run or cross-browser visual comparison was performed.

| Check | Result |
| --- | --- |
| `npm.cmd ci --offline --prefix $stage` with copies of the tracked package manifest and lockfile in a clean temporary directory | PASS, 279 packages installed, 0 vulnerabilities reported |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` from `Client` | PASS |
| `npm.cmd run test` from `Client` | PASS, 14 Vitest tests |
| `npm.cmd run test:e2e` with `COMMERCEMESH_E2E_ENV_FILE=../.env.commercemesh-verification` and `COMMERCEMESH_E2E_COMPOSE_PROJECT=commercemesh-finalcheck` | PASS, 14 Chromium tests against the live API |
| Photography visual verification against port 5174 | PASS, all 40 variants decoded at their expected dimensions, fallback and bilingual layouts verified, zero axe violations in sampled states |
| Photography flow verification against port 5175 | PASS, fallback and thumbnails verified in cart, checkout, and confirmed order, zero axe violations or page overflow in sampled states |

# Phase 06 mobile-first verification

The [Phase 06 report](verification/phase06-mobile.md) contains the pre-change audit, responsive and accessibility coverage, sandbox workflow evidence, desktop comparison, and limitations. The [Lighthouse metrics](verification/phase06-lighthouse.json) and [before-and-after screenshots](assets/screenshots/mobile-first/) were collected against production frontend previews using the live demo gateway.

# Phase 07 publication checks

The release combines the approved product photography and mobile experience. The public tree includes 40 optimized WebP files for eight products and 18 new curated screenshots. The wider screenshot archive remained local.

| Fresh release check | Result |
| --- | --- |
| `npm run lint` and `npm run typecheck` from `Client` | Passed |
| `npm run build` from `Client` | Production build passed |
| `npm run test` from `Client` | 14 passed |
| `npm run test:e2e` with the existing isolated verification stack | 17 live Chromium tests passed, including checkout replay, compensation, service recovery, and mobile operator workflows |
| Git whitespace validation, publication path and secret scan, and documentation reference checks | Passed |

The release reuses the Phase 06 browser matrix, axe results, desktop visual comparison, and Lighthouse measurements. Earlier backend checks retain their original provenance. Physical-device and field performance remain unverified.
