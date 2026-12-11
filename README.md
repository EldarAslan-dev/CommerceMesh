<p align="center">
  <img src="docs/assets/banner.svg" alt="CommerceMesh — Distributed Commerce Capstone banner showing YARP Gateway, Orders Saga Orchestrator, Catalog, Inventory, and PaymentSandbox" width="100%" />
</p>

<p align="center">
  <sub>Static banner fallback: <a href="docs/assets/banner-static.svg"><code>docs/assets/banner-static.svg</code></a></sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/.NET-10.0-071A12?style=flat-square" alt=".NET 10.0" />
  <img src="https://img.shields.io/badge/YARP-2.3.0-123824?style=flat-square" alt="YARP 2.3.0" />
  <img src="https://img.shields.io/badge/PostgreSQL-16.14%20(4%20DBs)-245D39?style=flat-square" alt="PostgreSQL 16.14" />
  <img src="https://img.shields.io/badge/RabbitMQ-4.2.5%20Quorum-245D39?style=flat-square" alt="RabbitMQ 4.2.5" />
  <img src="https://img.shields.io/badge/OpenTelemetry-OTLP-4E9864?style=flat-square" alt="OpenTelemetry OTLP" />
  <img src="https://img.shields.io/badge/React-19%20%2B%20TypeScript-071A12?style=flat-square" alt="React 19 and TypeScript" />
  <img src="https://img.shields.io/badge/i18n-EN%20%7C%20AZ-123824?style=flat-square" alt="Bilingual English and Azerbaijani" />
  <img src="https://img.shields.io/badge/Vite-8.4-245D39?style=flat-square" alt="Vite 8.4" />
</p>

# CommerceMesh — Distributed Commerce Capstone

Splitting orders, inventory, and payments out of a monolith creates partial failures, stock race conditions, duplicate message deliveries, and out-of-order outcomes that a single database transaction can no longer coordinate. **CommerceMesh** solves this across four independently persisted .NET 10 services behind a YARP gateway using an orchestrated checkout saga over RabbitMQ, transactional outbox/inbox tables, deterministic stock row locking, compensation fences, OpenTelemetry trace propagation, and a bilingual (`EN` default / `AZ`) React storefront and Dark Forest operator console.

> **Educational & Sandbox Scope:** CommerceMesh is a local distributed-systems capstone using synthetic catalog data and a deterministic payment sandbox (`Success` / `Decline`). It does **not** process real cards or money, does **not** deploy to production or Kubernetes, and is **not** independently security-certified or high-availability hardened.

---

## Table of Contents

- [Features by Role & Scope Boundaries](#features-by-role--scope-boundaries)
- [Bilingual Support (`EN` / `AZ`) & Frontend Architecture](#bilingual-support-en--az--frontend-architecture)
- [Verified Application Screenshots](#verified-application-screenshots)
- [System Architecture & Data Model](#system-architecture--data-model)
- [Tech Stack & Repository Layout](#tech-stack--repository-layout)
- [Requirements & Local Setup (Windows)](#requirements--local-setup-windows)
- [API Overview & Contracts](#api-overview--contracts)
- [Core Invariants & Failure Handling](#core-invariants--failure-handling)
- [Security, Tradeoffs & Known Limitations](#security-tradeoffs--known-limitations)
- [Verification Evidence & Frontend Optimization](#verification-evidence--frontend-optimization)
- [90-Second Demo Walk-Through](#90-second-demo-walk-through)
- [Learning Notes, Author & Acknowledgments](#learning-notes-author--acknowledgments)

---

## Features by Role & Scope Boundaries

### Implemented Capabilities

| Role | Implemented Capabilities |
| --- | --- |
| **Public (Anonymous)** | Explore the home overview & 4-stage saga walkthrough (`/`), browse and search active catalog products (`/catalog`, case-insensitive name/SKU match with escaped wildcards), inspect local cart preview (`/cart`), toggle UI language (`EN` default / `AZ`), register as `Customer` (`/register`), sign in (`/login`). |
| **Customer** | Submit idempotent checkouts (`/checkout`) with `Idempotency-Key` and explicit sandbox outcome (`Success` or `Decline`), receive `202 Accepted` immediately, poll active order state every 2 seconds until terminal (`Confirmed` or `Failed`), inspect own order history (`/orders`) and redacted event timeline (`/orders/:id`). |
| **Operator** | Monitor sagas by step (`/ops/sagas`), inspect saga state/timeline/deadlines and trigger version-guarded compensation retry (`/ops/sagas/:id`), search persisted saga events by exact correlation/order GUID (`/ops/events`), inspect observed downstream service readiness (`/ops/services`), manage catalog products with optimistic concurrency (`/ops/catalog`), initialize and adjust stock with confirmation dialogs and audit trail (`/ops/inventory`). |

### Explicit Scope Boundaries & Deferred Extensions

- **Bounded Capstone Scope:** 4 services + 1 YARP gateway, 4 isolated PostgreSQL databases, RabbitMQ quorum queues. No real PSP, no Kubernetes, no Kafka, no distributed two-phase commit (2PC), and no shared domain/EF persistence library.
- **Five Deferred Backend Extensions (Not Implemented by Design):** The approved Phase 01 baseline intentionally omits (1) saga age timestamps, (2) raw transport payload and delivery-attempt history endpoints, (3) order-to-OTLP trace-viewer links, (4) service uptime history, and (5) direct single-record Operator product/stock detail GET endpoints. The UI presents exact persisted contract data only (current deadline, recorded saga events, order correlation ID, readiness snapshots, and versioned list rows). See [docs/frontend-contract.md](docs/frontend-contract.md).

---

## Bilingual Support (`EN` / `AZ`) & Frontend Architecture

- **English Default with Explicit Azerbaijani Switch:** Powered by `i18next` + `react-i18next` with **no browser language auto-detection**. The UI always starts in English (`en`) unless the user explicitly switches to Azerbaijani (`az`) via the keyboard-accessible header language toggle. Selection persists in `localStorage` (`commercemesh.locale`) and synchronizes `<html lang>` so CSS case transforms handle Azerbaijani `İ`/`ı` accurately.
- **Bundle-Safe Namespaces:** `common` (`en`, 111 keys) and `storefront` (`en`, 129 keys) boot with the storefront; the `operator` namespace (221 keys) loads lazily only inside the role-guarded operator shell, and all `az` locale bundles load on demand. A Vitest AST + parity guard enforces 100% key/placeholder parity across all 461 keys per locale and fails on hardcoded JSX strings.
- **Contract-Safe Formatting:** Backend product names, descriptions, enum codes, saga step names, and event types remain verbatim wire values (mapped to localized labels with safe raw fallbacks). Currency (`AZN` via lossless `BigInt` minor units), numbers, dates, and text sorting use `Intl.NumberFormat`, `Intl.DateTimeFormat`, and `Intl.Collator`. Error copy maps strictly by API `error.code` and HTTP status rather than parsing server strings.
- **Evolved Visual & Motion System:** Light storefront (`#F8FCEF` Ivory, `#245D39` Emerald Forest) and Dark Forest operator console (`#071A12` Obsidian Green, `#123824` Deep Forest, `#B9F58B` Pistachio accents) paired with non-green WCAG AA status colors (cyan/cobalt/amber/crimson), self-hosted variable fonts (`Bricolage Grotesque`, `Inter`, `JetBrains Mono` with full `Ə ə I ı İ i Ö Ü Ç Ş Ğ` coverage), deterministic SVG/CSS product mesh plates (zero stock photos), Motion (`LazyMotion` + `domAnimation`) for React UI states, and scroll-gated lazy GSAP + ScrollTrigger solely on `/` (skipped entirely under `prefers-reduced-motion: reduce`; Lenis rejected to preserve native scroll and keyboard accessibility). See [docs/frontend/phase04-strategy.md](docs/frontend/phase04-strategy.md).

---

## Verified Application Screenshots

All screenshots below were captured via Playwright against the running Docker Compose stack using synthetic accounts and seeded catalog items (no credentials or tokens exposed). English (`EN`) is the default presentation, with verified Azerbaijani (`AZ`) captures included below.

### Storefront Overview, Catalog & Checkout Flow (`EN` Default)

| Storefront Home & Saga Walkthrough (Desktop 1440×900) | Active Product Catalog (Desktop 1440×900) |
| --- | --- |
| ![CommerceMesh home page showing Obsidian hero, live mesh overview, and catalog CTAs](docs/assets/screenshots/home-desktop.png) | ![CommerceMesh light storefront displaying seeded catalog products with deterministic mesh plates](docs/assets/screenshots/storefront-desktop.png) |
| *Editorial home page (`/`) with architectural grid, live service mesh summary, and scroll-driven saga walkthrough.* | *Public catalog served through `/api/catalog/products` with SKU/name search, deterministic SVG/CSS plates, and animated cart actions.* |

| Checkout with Sandbox Outcome (Desktop) | Confirmed Order Timeline (Desktop) |
| --- | --- |
| ![Customer checkout screen showing step rail, order summary, and sandbox Success or Decline selector](docs/assets/screenshots/checkout-desktop.png) | ![Confirmed order tracking screen showing StockReserved, PaymentSucceeded, and ReservationCommitted](docs/assets/screenshots/order-tracking-desktop.png) |
| *Checkout generates a stable `Idempotency-Key`, locks unresolved retries per customer, and explicitly labels sandbox payment modes.* | *Order reaches `Confirmed` only after `ReservationCommitted` is acknowledged by Inventory.* |

| Payment Decline & Stock Release Compensation (Desktop) | Live Service Outage — Held at `StockReserved` |
| --- | --- |
| ![Declined order screen showing PaymentFailed, ReservationReleased, and terminal Failed status](docs/assets/screenshots/order-decline-desktop.png) | ![Order held at StockReserved while PaymentSandbox container is stopped](docs/assets/screenshots/restart-in-progress-desktop.png) |
| *Declined payment transitions through `Compensating` until `ReservationReleased` restores stock, then marks `Failed`.* | *With `payment` stopped in Compose, stock remains reserved and the outbox preserves the pending `ChargeSandbox` command.* |

| PaymentSandbox Restarted — Eventual `Confirmed` | Dark Forest Operator Saga Dashboard (Desktop) |
| --- | --- |
| ![Order recovered and transitioned to Confirmed after PaymentSandbox restarts](docs/assets/screenshots/restart-recovered-desktop.png) | ![Dark Forest operator console showing service topology, real saga counts, and filterable table](docs/assets/screenshots/operator-dashboard-desktop.png) |
| *After `payment` restarts, durable outbox delivery completes payment and inventory commit without customer resubmission.* | *Role-guarded `/ops/sagas` console with real persisted counters, step filters, and primary dense data table.* |

### Dark Forest Operator Diagnostics (`EN` Default)

| Saga Detail & 4-Stage Progression Rail (Desktop) | Event Explorer by Correlation ID (Desktop) |
| --- | --- |
| ![Operator saga detail view showing durable step rail, deadline, version, and event history](docs/assets/screenshots/saga-detail-desktop.png) | ![Operator event explorer filtered by order correlation ID with detail inspector](docs/assets/screenshots/event-explorer-desktop.png) |
| *Shows saga progression, version, participant IDs, compensation flags, timeline, and version-guarded retry when in `Compensating`.* | *Filters persisted `SagaEvents` by exact order/correlation GUID (`GET /api/ops/events?orderId=...`).* |

| Downstream Service Readiness (Desktop) | Bilingual Azerbaijani (`AZ`) Storefront & Operator Console |
| --- | --- |
| ![Operator service readiness panel showing all four backend services healthy](docs/assets/screenshots/service-health-desktop.png) | ![Azerbaijani-localized Dark Forest operator dashboard verifying full diacritic rendering](docs/assets/screenshots/operator-dashboard-az-desktop.png) |
| *Live readiness observations aggregated by the Gateway (`GET /api/ops/services`).* | *Live `AZ` mode (`lang="az"`) rendering Azerbaijani `Ə ə I ı İ i Ö Ü Ç Ş Ğ` glyphs cleanly in self-hosted variable fonts.* |

### Selected Azerbaijani (`AZ`) & Responsive Mobile (`390×844`) Captures

| Home Overview (`AZ`, Desktop) | Storefront Catalog (`AZ`, Desktop) |
| --- | --- |
| ![Azerbaijani home overview page at 1440x900](docs/assets/screenshots/home-az-desktop.png) | ![Azerbaijani product catalog at 1440x900](docs/assets/screenshots/storefront-az-desktop.png) |

| Home (Mobile `390×844`) | Storefront (Mobile `390×844`) | Operator Console (Mobile `390×844`) |
| --- | --- | --- |
| ![Mobile home overview at 390x844](docs/assets/screenshots/home-mobile.png) | ![Mobile storefront at 390x844](docs/assets/screenshots/storefront-mobile.png) | ![Mobile operator dashboard at 390x844](docs/assets/screenshots/operator-dashboard-mobile.png) |

*Additional verified captures: [checkout-mobile.png](docs/assets/screenshots/checkout-mobile.png), [order-tracking-mobile.png](docs/assets/screenshots/order-tracking-mobile.png), [saga-detail-mobile.png](docs/assets/screenshots/saga-detail-mobile.png), [event-explorer-mobile.png](docs/assets/screenshots/event-explorer-mobile.png), [service-health-mobile.png](docs/assets/screenshots/service-health-mobile.png), and Phase 01 gateway smoke evidence [gateway-checkout-smoke.png](docs/evidence/gateway-checkout-smoke.png).*

> **Note on Distributed Tracing Visuals:** End-to-end OpenTelemetry trace propagation across all four services is verified by automated integration test `CM-09` (recorded shared trace `7280ef3dda77ac16b7df95d985a7a51e` in [docs/verification.md](docs/verification.md)). Because order-to-OTLP viewer links are an explicitly deferred extension, no trace-viewer screenshot is fabricated; the operator UI exposes order correlation IDs and durable event sequences directly.

---

## System Architecture & Data Model

### Service Topology

```mermaid
flowchart LR
    Browser["React 19 + TS Client (Vite :5173, /api proxy)"]
    Gateway["YARP Gateway (127.0.0.1:5080)"]

    Catalog["Catalog Service"]
    Orders["Orders Service (Auth + Saga Orchestrator)"]
    Inventory["Inventory Service"]
    Payment["PaymentSandbox Service"]

    CatalogDB[("PostgreSQL: catalog-db")]
    OrdersDB[("PostgreSQL: orders-db")]
    InventoryDB[("PostgreSQL: inventory-db")]
    PaymentDB[("PostgreSQL: payment-db")]

    MQ[["RabbitMQ 4.2.5 (commercemesh.v1 Quorum + DLQ)"]]
    OTLP["Optional OTLP Receiver (W3C traceparent)"]

    Browser -->|HTTP /api/*| Gateway
    Gateway -->|HTTP| Catalog
    Gateway -->|HTTP| Orders
    Gateway -->|HTTP| Inventory
    Gateway -.->|Readiness / OpenAPI| Payment

    Orders -->|Internal HTTP X-CommerceMesh-Service| Catalog
    Inventory -->|Internal HTTP X-CommerceMesh-Service| Catalog

    Orders <-->|Outbox / Inbox| MQ
    Inventory <-->|Outbox / Inbox| MQ
    Payment <-->|Outbox / Inbox| MQ

    Catalog --> CatalogDB
    Orders --> OrdersDB
    Inventory --> InventoryDB
    Payment --> PaymentDB

    Gateway -.->|OTLP| OTLP
    Catalog -.->|OTLP| OTLP
    Orders -.->|OTLP| OTLP
    Inventory -.->|OTLP| OTLP
    Payment -.->|OTLP| OTLP
```

### Bounded Service Responsibilities

| Service | Host Port | Owned PostgreSQL DB | Core Responsibility |
| --- | --- | --- | --- |
| **Gateway** | `127.0.0.1:5080` | None | YARP route/method allowlist, `X-CommerceMesh-Service` stripping, JWT auth & IP rate limiting, `/health/*`, `/api/ops/services`, Development Scalar UI. |
| **Catalog** | Internal only (`8080`) | `catalog` | Product catalog, normalized SKU uniqueness, AZN minor-unit prices, optimistic `Version`, private batch lookup `POST /internal/catalog/prices`. |
| **Orders** | Internal only (`8080`) | `orders` | Accounts (BCrypt + 15-min JWT), checkout validation & `IdempotencyRecord`, `Order` + `OrderLine` snapshots, `SagaOrchestrator`, `SagaTimeoutWorker`, `SagaEvent` timeline, `PendingSagaEvent`, Outbox/Inbox. |
| **Inventory** | Internal only (`8080`) | `inventory` | `Stock` balances (`AvailableQty`, `ReservedQty` >= 0), deterministic row locking, `Reservation` + `ReservationLine`, `ReservationCancellation` fence, `StockAdjustment` audit, `ReservationExpiryWorker`, Outbox/Inbox. |
| **PaymentSandbox** | Internal only (`8080`) | `payment` | Deterministic simulated charge (`Success` / `Decline`), `PaymentAttempt` (unique per order), `Refund`, `PaymentCancellation` fence, Outbox/Inbox. |

### Per-Service Data Model (No Cross-Database Foreign Keys)

```mermaid
erDiagram
    ACCOUNT ||--o{ ORDER : owns
    ORDER ||--|{ ORDER_LINE : snapshots
    ORDER ||--|| SAGA_STATE : tracks
    ORDER ||--o{ SAGA_EVENT : records
    ORDER ||--o{ PENDING_SAGA_EVENT : defers
    ORDER ||--o{ IDEMPOTENCY_RECORD : resolves

    PRODUCT {
        uuid Id PK
        string Sku UK
        long PriceMinor
        string Currency
        bool IsActive
        long Version
    }

    STOCK ||--o{ RESERVATION_LINE : allocates
    STOCK ||--o{ STOCK_ADJUSTMENT : audits
    RESERVATION ||--o{ RESERVATION_LINE : contains
    RESERVATION_CANCELLATION {
        uuid OrderId PK
        timestamp CreatedAt
    }

    PAYMENT_ATTEMPT ||--o| REFUND : may_refund
    PAYMENT_CANCELLATION {
        uuid OrderId PK
        timestamp CreatedAt
    }
```

*Each cluster resides in its own PostgreSQL database with an independent `__EFMigrationsHistory` table and non-superuser database owner. `Orders`, `Inventory`, and `PaymentSandbox` each also own local `OutboxMessages` and `InboxMessages` tables. See [docs/data-model.md](docs/data-model.md) and [docs/architecture.md](docs/architecture.md).*

### Checkout Success & Payment Decline Compensation Sequence

```mermaid
sequenceDiagram
    actor Customer
    participant GW as YARP Gateway
    participant Orders as Orders (Saga)
    participant Catalog as Catalog
    participant MQ as RabbitMQ
    participant Inv as Inventory
    participant Pay as PaymentSandbox

    Customer->>GW: POST /api/orders + Idempotency-Key
    GW->>Orders: Forward (JWT verified)
    Orders->>Catalog: POST /internal/catalog/prices (service key)
    Catalog-->>Orders: Active product names & AZN minor prices
    Orders->>Orders: Single TX: Order(Pending) + Saga + Idempotency + Outbox(ReserveStock)
    Orders-->>Customer: 202 Accepted {id, status: Pending, totalMinor}

    Orders->>MQ: ReserveStock (v1 envelope + traceparent)
    MQ->>Inv: Consume ReserveStock (advisory lock + FOR UPDATE stock rows)
    Inv->>MQ: StockReserved
    MQ->>Orders: Consume StockReserved -> StockReserved + Outbox(ChargeSandbox)

    Orders->>MQ: ChargeSandbox {scenario}
    MQ->>Pay: Consume ChargeSandbox

    alt Scenario = Success
        Pay->>MQ: PaymentSucceeded
        MQ->>Orders: Consume PaymentSucceeded -> Paid + Outbox(CommitReservation)
        Orders->>MQ: CommitReservation
        MQ->>Inv: Consume CommitReservation (deduct ReservedQty)
        Inv->>MQ: ReservationCommitted
        MQ->>Orders: Consume ReservationCommitted -> Confirmed
    else Scenario = Decline
        Pay->>MQ: PaymentFailed (sandbox_declined)
        MQ->>Orders: Consume PaymentFailed -> Compensating + Outbox(ReleaseReservation)
        Orders->>MQ: ReleaseReservation
        MQ->>Inv: Consume ReleaseReservation (restore AvailableQty + fence)
        Inv->>MQ: ReservationReleased
        MQ->>Orders: Consume ReservationReleased -> Failed
    end
```

### Order & Saga State Machine

```mermaid
stateDiagram-v2
    [*] --> Pending: Checkout persisted (AwaitingStock)
    Pending --> StockReserved: StockReserved (AwaitingPayment)
    Pending --> Failed: StockRejected (zero payment attempts)
    Pending --> Compensating: Step timeout after 3 retries

    StockReserved --> Paid: PaymentSucceeded (AwaitingCommit)
    StockReserved --> Compensating: PaymentFailed / timeout

    Paid --> Confirmed: ReservationCommitted
    Paid --> Compensating: ReservationCommitRejected / timeout

    Compensating --> Compensating: Late PaymentSucceeded triggers RefundSandbox or Operator retry
    Compensating --> Failed: Both ReservationReleased and PaymentRefunded acknowledged

    Confirmed --> [*]
    Failed --> [*]
```

---

## Tech Stack & Repository Layout

- **Backend:** .NET `10.0.302` (`net10.0`, centralized versions in [Directory.Packages.props](Directory.Packages.props) with lock files), ASP.NET Core Controllers, YARP `2.3.0`, EF Core `10.0.10`, Npgsql `10.0.0`, RabbitMQ.Client `7.2.0`, BCrypt.Net-Next `4.0.3`, Scalar.AspNetCore `2.12.0`, OpenTelemetry `1.15.x`, xUnit `2.9.3`, Testcontainers `4.17.0`.
- **Frontend:** React `19.3.1`, TypeScript `6.0.3`, Vite `8.4.2` (Rolldown), Tailwind CSS `4.3.5`, React Router `7.18.7`, TanStack Query `5.108.7`, Axios `1.22.0`, React Hook Form `7.93.0`, Zod `4.6.7`, `lossless-json` `4.3.4`, Zustand `5.1.0`, Lucide `1.90.0`, Motion `15.0.2`, GSAP `3.15.1` (lazy Home scroll only), `i18next` `27.2.12`, `react-i18next` `18.0.3`, `@fontsource-variable/{bricolage-grotesque,inter,jetbrains-mono}` `5.3.1`, Vitest `5.1.2`, Playwright `1.61.1`, `@axe-core/playwright` `4.14.1`.
- **Infrastructure:** Docker Compose, PostgreSQL `16.14-alpine` (4 containers), RabbitMQ `4.2.5-management`.

```text
CommerceMesh/
├── CommerceMesh.slnx              # .NET 10 solution (8 projects)
├── Directory.Build.props          # net10.0, nullable, lock-file restore
├── Directory.Packages.props       # Central pinned NuGet versions
├── global.json                    # .NET SDK 10.0.302 pin
├── compose.yaml                   # 4 PostgreSQL DBs, RabbitMQ, 4 services, YARP Gateway
├── .env.example                   # Required environment variable template (no secrets)
├── Gateway/                       # YARP reverse proxy, route allowlist, health aggregation
├── Contracts/V1/                  # Versioned v1 event/command DTOs & EventEnvelope only
├── Infrastructure/
│   ├── Containers/                # DB non-superuser init script & RabbitMQ quorum DLX script
│   ├── Messaging/                 # OutboxWorker, InboxConsumer, BrokerTopology, DeadLetterReplay
│   ├── Persistence/               # Health checks & design-time DB helpers
│   └── Web/                       # Shared platform setup, JWT/internal auth, ProblemDetails, OTel
├── Services/
│   ├── Catalog/                   # Product API, pricing internal endpoint, CatalogDbContext + migrations
│   ├── Orders/                    # Auth, CheckoutService, SagaOrchestrator, OrdersDbContext + migrations
│   ├── Inventory/                 # Stock API, ReservationService, ExpiryWorker, InventoryDbContext + migrations
│   └── PaymentSandbox/            # Deterministic PaymentService, PaymentDbContext + migrations
├── Tests/
│   ├── UnitTests/                 # CheckoutRules & EventEnvelope unit tests (8 cases)
│   └── IntegrationTests/          # Real multi-process + Testcontainers acceptance tests (12 cases)
├── Client/
│   ├── public/brand/              # Original CommerceMesh SVG mark and favicon
│   ├── src/                       # React/TS app: app/, components/, features/, i18n/, lib/, pages/, stores/, styles/
│   └── tests/e2e/                 # Playwright live EN/AZ workflow, motion, recovery, viewport & axe E2E suite (14 tests)
└── docs/
    ├── architecture.md            # Detailed backend runtime, messaging & maintenance guide
    ├── api-contract.md            # Authoritative HTTP contract & ProblemDetails taxonomy
    ├── data-model.md              # Per-service tables, keys, indexes & invariants
    ├── frontend-contract.md       # Route-to-endpoint mapping, i18n & deferred extension list
    ├── frontend/                  # Phase 04 redesign strategy & operator data inventory
    ├── verification.md            # Complete recorded & newly executed test, audit & performance evidence
    ├── verification/              # Phase 04 baseline vs. final JSON/Markdown performance & responsive reports
    ├── learning-notes.md          # Core invariant, tradeoff, failure walkthrough & 5 interview Q&As
    ├── api.http                   # Reproducible gateway HTTP request collection
    └── assets/                    # Evolved SVG banners and 22 verified EN/AZ desktop/mobile screenshots
```

---

## Requirements & Local Setup (Windows)

### Prerequisites

- **Docker Desktop** running in **Linux container mode**
- **.NET 10 SDK** (`10.0.302` or compatible feature band per [global.json](global.json)) — required for host builds and tests
- **Node.js `>= 24.0.0`** and **npm** — required for the React client

### 1. Clone & Configure Local Environment

Replace `<your-repo-url>` with your repository clone URL if cloning remotely:

```cmd
git clone <your-repo-url> CommerceMesh
cd CommerceMesh
copy .env.example .env
```

Edit `.env` and populate every key with **unique local values** (never commit `.env`):
- **PostgreSQL & RabbitMQ passwords** (`*_DB_PASSWORD`, `*_DB_ADMIN_PASSWORD`, `RABBITMQ_PASSWORD`): unique hexadecimal strings.
- **Signing & internal service keys** (`JWT_KEY`, `CATALOG_SERVICE_KEY`, `INVENTORY_SERVICE_KEY`): at least 32 random bytes each.
- **Synthetic Operator seed** (`OPERATOR_EMAIL`, `OPERATOR_PASSWORD`): synthetic email and a 12–72 UTF-8 byte password (Development seed only).
- **Optional OTLP receiver** (`OTEL_EXPORTER_OTLP_ENDPOINT`): leave blank or point to a local OpenTelemetry collector.

### 2. Start Infrastructure, Configure Quorum Policy, Build, Migrate & Seed

From the repository root (works in Windows CMD or PowerShell):

```cmd
docker compose up -d --wait catalog-db orders-db inventory-db payment-db rabbitmq
docker compose exec -T rabbitmq sh /etc/rabbitmq/configure-commercemesh.sh
docker compose build
docker compose run --rm catalog --migrate --seed
docker compose run --rm orders --migrate --seed
docker compose run --rm inventory --migrate --seed
docker compose run --rm payment --migrate
docker compose up -d --wait
```

Verify Gateway readiness returns HTTP `200`:

```powershell
Invoke-RestMethod http://127.0.0.1:5080/health/ready
```

### 3. Start the Frontend Client (Separate Terminal)

```cmd
cd Client
npm ci
npm run dev
```

### Local Service URLs

| Surface | URL | Notes |
| --- | --- | --- |
| **Storefront & Operator UI** | `http://127.0.0.1:5173` | Vite dev server proxies `/api` to `http://127.0.0.1:5080` |
| **YARP API Gateway** | `http://127.0.0.1:5080` | Only host-published Compose port |
| **Gateway Readiness** | `http://127.0.0.1:5080/health/ready` | `200` when all four downstream services report healthy |
| **Scalar API Docs (Dev)** | `http://127.0.0.1:5080/scalar/v1` | Development only; service specs at `/docs/{catalog\|orders\|inventory\|payment}/openapi.json` |

Stop containers without removing volumes:

```cmd
docker compose stop
```

---

## API Overview & Contracts

All public application routes are served under `/api` through the YARP Gateway with camelCase JSON, UTC ISO 8601 timestamps, integer AZN minor units (`int64`), and `application/problem+json` error responses (`status`, `title`, `instance`, `traceId`, `code`, plus `errors` on `400`).

| Method & Path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Anonymous | Register `Customer` account (`201`, 15-min JWT + profile) |
| `POST /api/auth/login` | Anonymous | Authenticate `Customer` or seeded `Operator` (`200`) |
| `GET /api/catalog/products` | Anonymous | Paginated active catalog (`search`, `page`, `pageSize`) |
| `GET /api/catalog/products/{id}` | Anonymous | Single active product (`404` if inactive/missing) |
| `POST /api/orders` | Customer | Idempotent checkout (`Idempotency-Key`, returns `202 Accepted`) |
| `GET /api/orders/my` | Customer | Own order history (`status`, `page`, `pageSize`) |
| `GET /api/orders/{id}` | Customer (Owner) | Own order details & line snapshots (`404` for other owners) |
| `GET /api/orders/{id}/timeline` | Customer (Owner) | Own redacted order timeline ordered by sequence |
| `GET /api/ops/sagas` | Operator | Paginated saga list filtered by `state` |
| `GET /api/ops/sagas/{id}` | Operator | Saga state, step, deadline, version, participant IDs |
| `POST /api/ops/sagas/{id}/retry` | Operator | Retry eligible `Compensating` saga (`reason`, `expectedVersion` -> `202`) |
| `GET /api/ops/events` | Operator | Paginated saga events (`orderId` GUID filter) |
| `GET /api/ops/services` | Operator | Observed downstream readiness snapshots |
| `GET / POST / PUT /api/ops/catalog/products[/{id}]` | Operator | List (including inactive), create (`201`), update with optimistic `version` |
| `GET /api/ops/inventory` · `POST /api/ops/inventory/adjust` | Operator | List stock and submit version-checked stock adjustments (delta + audit) |
| `GET /health/live` · `GET /health/ready` | Infrastructure | Process liveness and downstream readiness |

- **Authoritative Specs:** [docs/api-contract.md](docs/api-contract.md) · [docs/frontend-contract.md](docs/frontend-contract.md) · [docs/api.http](docs/api.http)
- **Private Service-Only Routes (Never Exposed by Gateway):** `POST /internal/catalog/prices` and `POST /internal/inventory/seed` require `X-CommerceMesh-Service` (which the Gateway explicitly strips from external traffic).

---

## Core Invariants & Failure Handling

1. **No Overselling & Non-Negative Balances (`ReservationService` + `InventoryRepository`):** Stock rows are locked in deterministic `ORDER BY "ProductId" FOR UPDATE` order inside a PostgreSQL transaction. Reservations are all-or-none; `AvailableQty >= 0` and `ReservedQty >= 0` are enforced both in domain logic and database check constraints.
2. **Never Confirm Before Inventory Commit (`SagaOrchestrator`):** `PaymentSucceeded` transitions an order to `Paid` (`AwaitingCommit`) and enqueues `CommitReservation`. The order reaches `Confirmed` only after `ReservationCommitted` matches the order's `ReservationId`.
3. **Single-Transaction Order Acceptance & Idempotency (`CheckoutService`):** After bounded Catalog pricing lookup (no client-trusted prices), `Orders` persists `Order`, `OrderLine` snapshots (using `checked` arithmetic), `SagaState`, initial `SagaEvent`, `IdempotencyRecord`, and `OrderCreated` + `ReserveStock` outbox entries in one commit. Reusing `(CustomerId, Key)` with the same canonical request hash replays the original acceptance; a different payload returns `409` (`idempotency_conflict`).
4. **Transactional Outbox, Inbox & Per-Order Serialization (`OutboxWorker<T>`, `InboxConsumer<T>`):** Outbox publishing uses `FOR UPDATE SKIP LOCKED` with a 30-second lease, mandatory routing, persistent delivery, publisher confirms, and bounded retries (`30s`, `2m`, `10m`) before `DeadLetter`. Consumers serialize per order via `pg_advisory_xact_lock(hashtextextended(orderId, 0))`, deduplicate on `(Consumer, EventId)`, and commit inbox + domain state + outgoing messages before `BasicAckAsync`.
5. **Compensation Fences & Late/Out-of-Order Outcomes (`ReservationCancellation`, `PaymentCancellation`, `PendingSagaEvent`):** Release and refund commands write durable cancellation fences even before a reserve or charge arrives, blocking delayed commands from recreating canceled side effects. Valid out-of-order outcomes are persisted in `PendingSagaEvents` and reconciled deterministically; malformed outcomes are rejected to the quorum DLQ (`x-delivery-limit: 20`). A late `PaymentSucceeded` during `Compensating` triggers `RefundSandbox`, and the saga stays `Compensating` until both `AwaitingRelease` and `AwaitingRefund` clear.
6. **Maintenance Replay & Optimistic Concurrency (`DeadLetterReplay`):** CLI flags `--replay-outbox <eventId>` and `--replay-inbox <eventId>` preserve original event IDs so inbox/business deduplication prevents duplicate effects. Client and server round-trip `int64` minor amounts and entity versions losslessly via `lossless-json`.

---

## Security, Tradeoffs & Known Limitations

### Security Controls Implemented

- **Defense-in-Depth Auth:** Gateway enforces route/method allowlists, strips `X-CommerceMesh-Service`, and validates JWTs; downstream services independently verify JWT signature, issuer, audience, expiry (15 minutes), roles, and order ownership (returning `404` for cross-customer order reads).
- **In-Memory Client Sessions:** Access tokens stay strictly in memory (`AuthProvider`), never in `localStorage` or `sessionStorage`. Query cache keys are scoped per user and cleared on logout/expiry; unresolved checkout attempts are bound to the initiating customer.
- **Database & Network Isolation:** Four separate PostgreSQL databases with non-superuser owners (`init-database.sh`); only `127.0.0.1:5080` is published in Compose. Passwords use BCrypt (`12–72` UTF-8 bytes) and all secrets come from `.env` / environment variables.
- **Rate Limiting & Safe Errors:** Separate Gateway IP throttles and Orders account login throttle; expected business errors return structured `ProblemDetails` without stack traces or internal details.

### Tradeoffs & Known Limitations

- **Orchestrated Saga vs. 2PC / Choreography:** Choosing a central `Orders` orchestrator makes compensation rules, timeouts, and operator recovery explicit and inspectable, at the cost of `Orders` owning cross-step coordination state and eventual consistency windows.
- **Single-Host Demo Infrastructure:** Local Compose runs HTTP on loopback without TLS certificates, multi-node RabbitMQ clustering, gateway horizontal replicas, or an external identity provider.
- **Package vs. Runtime Audit Scope:** Recorded `npm audit` and `NuGetAudit` checks cover locked application dependencies only; container OS image scanning and non-Chromium cross-browser testing were outside the audit scope.
- **Session Reload Behavior:** Because tokens are memory-only (no refresh cookie store), reloading the browser requires re-authentication.

---

## Verification Evidence & Frontend Optimization

> **Provenance Notice:** Backend build, audit, migration, and 20 unit/integration results (`CM-01`–`CM-09`) come from the **previously recorded Phase 01 Codex baseline** in [docs/verification.md](docs/verification.md) (backend code was untouched in Phase 04). All frontend lint, typecheck, 14 Vitest unit/i18n/contrast tests, production build, `npm audit`, Lighthouse mobile metrics, 6-width responsive captures, and 14 live Chromium Playwright E2E tests (`en` + `az`, axe-core WCAG 2.0/2.1 A/AA) were **newly executed in Phase 04** against the running Docker Compose stack.

### Automated Test Summary (48 / 48 Passed — 20 Previously Recorded Backend + 28 Newly Executed Frontend)

| Suite | Command | Provenance | Result |
| --- | --- | --- | --- |
| **Backend Restore & Audit** | `dotnet restore CommerceMesh.slnx --locked-mode -p:NuGetAudit=true -p:NuGetAuditMode=all` | Recorded (Phase 01) | **PASS** — 0 vulnerable packages across 8 projects |
| **Backend Build** | `dotnet build CommerceMesh.slnx --no-restore` | Recorded (Phase 01) | **PASS** — 0 warnings, 0 errors |
| **Backend Unit & Integration** | `$env:COMMERCEMESH_INTEGRATION='1'; dotnet test CommerceMesh.slnx --no-build --logger 'console;verbosity=detailed'` | Recorded (Phase 01) | **PASS** — 8 unit + 12 integration (0 failed, 0 skipped) |
| **EF Migrations Check** | `dotnet ef migrations has-pending-model-changes --project Services/<service> --no-build` | Recorded (Phase 01) | **PASS** — all 4 services clean |
| **Frontend Audit** | `npm audit --json` (in `Client/`) | **Newly Executed (Phase 04)** | **PASS** — 0 known vulnerabilities across 286 packages |
| **Frontend Lint, Types & Unit** | `npm run lint` · `npm run typecheck` · `npm run test` (in `Client/`) | **Newly Executed (Phase 04)** | **PASS** — 14 tests (6 component/auth/lossless + 4 WCAG AA contrast + 4 i18n parity/AST/pseudo-locale) |
| **Frontend Production Build** | `npm run build` (in `Client/`) | **Newly Executed (Phase 04)** | **PASS** — 1.22s, 0 chunk warnings; GSAP & operator/az chunks isolated |
| **Playwright Live E2E (`EN` & `AZ`)** | `npm run test:e2e` (in `Client/`, against live Compose) | **Newly Executed (Phase 04)** | **PASS** — 14 live Chromium tests (1.6m), 6 widths (`360/390/768/1024/1440/1920px`), reduced-motion, ScrollTrigger cleanup, +40% pseudo-locale, axe WCAG 2.0/2.1 A/AA |

### Recorded & Newly Verified Acceptance Coverage

| Scope | Acceptance IDs | Evidence |
| --- | --- | --- |
| **Backend (`9/9`, Recorded)** | `CM-01` – `CM-09` | Insufficient stock fails with 0 payment attempts (`CM-01`); decline releases stock before `Failed` (`CM-02`); `Confirmed` waits for `ReservationCommitted` across Inventory outage (`CM-03`); duplicate checkout/commands/events produce one effect & `409` on key conflict (`CM-04`); RabbitMQ/Orders restart & CLI `--replay-outbox`/`--replay-inbox` preserve IDs (`CM-05`); 3 retries, timeout, late `PaymentSucceeded` refund, out-of-order commit reversal, malformed DLQ quarantine & version-guarded operator retry (`CM-06`); 2 Inventory replicas competing on last unit never oversell (`CM-07`); anonymous/role/owner/internal-route & 4-DB isolation (`CM-08`); 4-service OTLP shared trace `7280ef3dda77ac16b7df95d985a7a51e` (`CM-09`). |
| **Frontend (`P02-01`–`P02-07` + Phase 04)** | Bilingual, Motion, A11y & Performance | Verified gateway contract mapping, evolved Obsidian/Forest/Pistachio design system with programmatic WCAG AA contrast tests, `EN`/`AZ` i18n with AST guard, Motion + lazy GSAP ScrollTrigger cleanup, in-memory auth & `lossless-json` `int64`, storefront/checkout/replay/tracking, operator saga/event/health/retry & version-conflict catalog/stock flows, and 22 live EN/AZ screenshots. |

### Phase 04 Frontend Performance & Bundle Results (Baseline vs. Final)

Measured against Vite production preview (`http://127.0.0.1:5175`) backed by the live Compose stack ([docs/verification/phase04-baseline.md](docs/verification/phase04-baseline.md) vs. [docs/verification/phase04-final.md](docs/verification/phase04-final.md)):

| Metric | Pre-Phase 04 Baseline (`4ffefca`) | Phase 04 Final | Budget / Delta |
| --- | ---: | ---: | --- |
| **Cold Storefront JS (Home & Catalog)** | `626.93 kB` raw / `203.98 kB` gz | **`621.19 kB` raw / `204.22 kB` gz** | **`+0.24 kB` gz** (budget: `<= +15.00 kB`, zero GSAP/operator JS) |
| **Lighthouse Mobile Home (`/`) — Perf / A11y** | `92` / `100` | **`100` / `100`** | `+8` Perf, `100` A11y |
| **Lighthouse Mobile Home (`/`) — LCP / CLS / TBT** | `2593 ms` / `0.1412` / `41 ms` | **`752 ms` / `0.0000` / `42 ms`** | LCP `<= 2500 ms`, CLS `<= 0.05` |
| **Lighthouse Mobile Catalog (`/catalog`) — Perf / A11y** | `91` / `100` | **`99` / `100`** | `+8` Perf, `100` A11y |
| **Lighthouse Mobile Catalog (`/catalog`) — LCP / CLS / TBT** | `2720 ms` / `0.1412` / `20 ms` | **`756 ms` / `0.0153` / `95 ms`** | LCP `<= 2500 ms`, CLS `<= 0.05` |
| **Auth Mobile Checkout / Operator Max Long Task** | `0 ms` / `0 ms` | **`0 ms` / `0 ms`** | No animation long task `> 200 ms` |

Full command logs, chunk breakdowns, and historical Phase 01/02/03 evidence are preserved in [docs/verification.md](docs/verification.md) and [docs/verification/phase04-final.md](docs/verification/phase04-final.md).

---

## 90-Second Demo Walk-Through

Use synthetic accounts configured in your local `.env` (never real credentials):

1. **Storefront & Registration (0:00–0:20):** Open `http://127.0.0.1:5173` (English default; toggle `EN / AZ` anytime in the top bar), explore the home overview, open `/catalog`, search `MESH`, add `MESH-001` (`Desk lamp`, `39.90 AZN`) to the cart, and register a synthetic customer at `/register`.
2. **Happy-Path Checkout (0:20–0:40):** Go to `/checkout`, select **Success**, submit (`202 Accepted`), and watch `/orders/:id` poll until `StockReserved` → `PaymentSucceeded` → `ReservationCommitted` → `Confirmed`.
3. **Payment Decline & Compensation (0:40–1:00):** Place a second checkout with **Decline**; observe `PaymentFailed` → `Compensating` → `ReservationReleased` → `Failed` with reserved stock restored.
4. **Dark Forest Operator Console & Outage Recovery (1:00–1:30):** Sign out, sign in with your `.env` seeded `Operator`, open `/ops/sagas` to inspect the declined saga detail and click into `/ops/events?orderId=<id>` to trace correlation events, then view `/ops/services` (optionally run `docker compose stop payment` and `docker compose start payment` during checkout to demonstrate live `StockReserved` → `Confirmed` recovery).

A condensed presenter script is included in [docs/learning-notes.md](docs/learning-notes.md#90-second-live-demo-script).

---

## Learning Notes, Author & Acknowledgments

- **Engineering Reflections & Interview Prep:** Read [docs/learning-notes.md](docs/learning-notes.md) for the core invariant breakdown, orchestrated-saga tradeoff, out-of-order/timeout failure recovery walkthrough, concrete next improvement, and 5 technically grounded interview Q&As referencing exact source classes and tables.
- **Author:** Eldar Aslanov — [github.com/EldarAslan-dev](https://github.com/EldarAslan-dev)
- **Dependency Licenses & Acknowledgments:** Third-party packages are pinned in [Directory.Packages.props](Directory.Packages.props) and [Client/package.json](Client/package.json) (MIT for ASP.NET Core, EF Core, YARP, Scalar, Testcontainers, BCrypt.Net-Next, React, Vite, Tailwind, TanStack Query, Zod, Zustand, Lucide, Motion, `i18next`, `react-i18next`; OFL-1.1 for `@fontsource-variable/*` self-hosted fonts; GSAP Standard No-Charge License for `gsap`; PostgreSQL License for Npgsql; Apache-2.0 for OpenTelemetry, xUnit, Playwright; Apache-2.0/MPL-2.0 for RabbitMQ.Client). Brand SVGs and screenshots are original project assets.
