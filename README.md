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
- [Mobile experience](#mobile-experience)
- [Desktop experience](#desktop-experience)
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

- **English Default with Explicit Azerbaijani Switch:** Powered by `i18next` + `react-i18next` with **no browser language auto-detection**. The UI always starts in English (`en`) unless the user explicitly switches to Azerbaijani (`az`) from the desktop header, mobile account sheet, or operator header. Selection persists in `localStorage` (`commercemesh.locale`) and synchronizes `<html lang>` so CSS case transforms handle Azerbaijani `İ`/`ı` accurately.
- **Bundle-Safe Namespaces:** The English common and storefront namespaces boot with the storefront. The operator namespace loads inside the role-guarded operator shell, and Azerbaijani bundles load on demand. Vitest checks translation key and placeholder parity and detects hardcoded JSX strings.
- **Contract-Safe Formatting:** Backend product names, descriptions, enum codes, saga step names, and event types remain verbatim wire values (mapped to localized labels with safe raw fallbacks). Currency (`AZN` via lossless `BigInt` minor units), numbers, dates, and text sorting use `Intl.NumberFormat`, `Intl.DateTimeFormat`, and `Intl.Collator`. Error copy maps strictly by API `error.code` and HTTP status rather than parsing server strings.
- **Evolved Visual & Motion System:** Light storefront (`#F8FCEF` Ivory, `#245D39` Emerald Forest) and Dark Forest operator console (`#071A12` Obsidian Green, `#123824` Deep Forest, `#B9F58B` Pistachio accents) paired with non-green WCAG AA status colors (cyan/cobalt/amber/crimson), self-hosted variable fonts (`Bricolage Grotesque`, `Inter`, `JetBrains Mono` with full `Ə ə I ı İ i Ö Ü Ç Ş Ğ` coverage), eight original product photos with deterministic SVG/CSS fallbacks, Motion (`LazyMotion` + `domAnimation`) for React UI states, and scroll-gated lazy GSAP + ScrollTrigger on the desktop home page (skipped entirely under `prefers-reduced-motion: reduce`; Lenis rejected to preserve native scroll and keyboard accessibility). See [docs/frontend/phase04-strategy.md](docs/frontend/phase04-strategy.md).

---

## Mobile experience

The storefront pairs a compact header with role-aware bottom navigation and a cart count that updates as customers shop. Eight original product photographs are delivered as responsive WebP variants. The catalog uses two columns when space allows, and each product opens a detail sheet. Cart controls, sandbox checkout, and order tracking fit narrow screens without covering form controls.

The Dark Forest console gives operators compact KPI cards, touch-friendly product and inventory management, and an event inspector that opens over the list. It uses the same live saga, compensation, and readiness data as desktop.

| Mobile home | Product catalog | Operator console in Azerbaijani |
| --- | --- | --- |
| ![CommerceMesh mobile home with the service mesh and catalog entry point](docs/assets/screenshots/mobile-first/after/en-home.png) | ![Two-column CommerceMesh mobile catalog with original product photography](docs/assets/screenshots/mobile-first/after/en-catalog.png) | ![Azerbaijani Dark Forest operator console with saga metrics and topology](docs/assets/screenshots/mobile-first/after/az-operator-dashboard.png) |

See the [product detail sheet](docs/assets/screenshots/mobile-first/after/en-product-selection.png), [sandbox checkout](docs/assets/screenshots/mobile-first/after/en-checkout-payment.png), [confirmed order](docs/assets/screenshots/mobile-first/after/en-order-confirmed.png), and [event inspector](docs/assets/screenshots/mobile-first/after/en-event-details.png). The captures use synthetic accounts and the live local stack. [Responsive audit and before-and-after evidence](docs/verification/phase06-mobile.md)

## Desktop experience

| Storefront home | Active catalog | Dark Forest operator dashboard |
| --- | --- | --- |
| ![CommerceMesh desktop home with a service mesh and entry points for shopping](docs/assets/screenshots/mobile-first/after/desktop-home.png) | ![CommerceMesh desktop catalog showing the photographed products](docs/assets/screenshots/mobile-first/after/desktop-catalog.png) | ![CommerceMesh desktop operator dashboard showing service topology and saga metrics](docs/assets/screenshots/operator-dashboard-desktop.png) |

Use the desktop console to inspect [saga progression](docs/assets/screenshots/saga-detail-desktop.png), [events by correlation ID](docs/assets/screenshots/event-explorer-desktop.png), and [service readiness](docs/assets/screenshots/service-health-desktop.png). The recorded [outage](docs/assets/screenshots/restart-in-progress-desktop.png) and [recovery](docs/assets/screenshots/restart-recovered-desktop.png) show checkout resuming when PaymentSandbox comes back online.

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
    └── assets/                    # Original SVG banners and curated EN/AZ captures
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
- **Package vs. Runtime Audit Scope:** Recorded `npm audit` and `NuGetAudit` checks cover locked application dependencies only; the recorded package audits exclude container OS images.
- **Session Reload Behavior:** Because tokens are memory-only (no refresh cookie store), reloading the browser requires re-authentication.

---

## Verification Evidence & Frontend Optimization

| Suite | Command | Result and provenance |
| --- | --- | --- |
| Frontend lint, types, and production build | `npm run lint`, `npm run typecheck`, `npm run build` from `Client` | Passed during release verification |
| Frontend unit tests | `npm run test` from `Client` | 14 passed during release verification |
| Live browser flows | `npm run test:e2e` from `Client` against the isolated Compose stack | 17 passed during release verification |
| Backend unit and integration tests | `dotnet test CommerceMesh.slnx` with integration tests enabled | 20 passed in the recorded backend baseline |

The live browser suite exercises mobile product selection and checkout, bilingual navigation, order ownership, idempotent replay, saga compensation, service recovery, and operator version conflicts. [Release checks and backend evidence](docs/verification.md)

The recorded mobile audit covered 12 viewport sizes in Chromium and four each in WebKit and Firefox. It found no horizontal page overflow or axe violations in the audited English and Azerbaijani states. Thirty-six settled desktop comparison views matched their baselines. [Route and viewport evidence](docs/verification/phase06-viewports.json)

| Mobile Lighthouse | LCP | CLS | Total Blocking Time |
| --- | ---: | ---: | ---: |
| Home | 0.76 s | 0.008 | 116 ms |
| Catalog | 2.49 s | 0.022 | 32 ms |

The Lighthouse results are individual local lab samples. Home's final sample showed higher Total Blocking Time than its baseline. Physical-device behavior, real virtual keyboards, and field performance remain unverified. [Methodology and recorded metrics](docs/verification/phase06-mobile.md#mobile-lighthouse-comparison)

---

## 90-Second Demo Walk-Through

Use synthetic accounts configured in your local `.env` (never real credentials):

1. **Storefront & Registration (0:00–0:20):** Open `http://127.0.0.1:5173` (English default; switch `EN / AZ` from the desktop header or mobile account sheet), explore the home overview, open `/catalog`, search `MESH`, add `MESH-001` (`Desk lamp`, `39.90 AZN`) to the cart, and register a synthetic customer at `/register`.
2. **Happy-Path Checkout (0:20–0:40):** Go to `/checkout`, select **Success**, submit (`202 Accepted`), and watch `/orders/:id` poll until `StockReserved` → `PaymentSucceeded` → `ReservationCommitted` → `Confirmed`.
3. **Payment Decline & Compensation (0:40–1:00):** Place a second checkout with **Decline**; observe `PaymentFailed` → `Compensating` → `ReservationReleased` → `Failed` with reserved stock restored.
4. **Dark Forest Operator Console & Outage Recovery (1:00–1:30):** Sign out, sign in with your `.env` seeded `Operator`, open `/ops/sagas` to inspect the declined saga detail and click into `/ops/events?orderId=<id>` to trace correlation events, then view `/ops/services` (optionally run `docker compose stop payment` and `docker compose start payment` during checkout to demonstrate live `StockReserved` → `Confirmed` recovery).

A condensed presenter script is included in [docs/learning-notes.md](docs/learning-notes.md#90-second-live-demo-script).

---

## Learning Notes, Author & Acknowledgments

- **Engineering Reflections & Interview Prep:** Read [docs/learning-notes.md](docs/learning-notes.md) for the core invariant breakdown, orchestrated-saga tradeoff, out-of-order/timeout failure recovery walkthrough, concrete next improvement, and 5 technically grounded interview Q&As referencing exact source classes and tables.
- **Author:** Eldar Aslanov — [github.com/EldarAslan-dev](https://github.com/EldarAslan-dev)
- **Dependency Licenses & Acknowledgments:** Third-party packages are pinned in [Directory.Packages.props](Directory.Packages.props) and [Client/package.json](Client/package.json) (MIT for ASP.NET Core, EF Core, YARP, Scalar, Testcontainers, BCrypt.Net-Next, React, Vite, Tailwind, TanStack Query, Zod, Zustand, Lucide, Motion, `i18next`, `react-i18next`; OFL-1.1 for `@fontsource-variable/*` self-hosted fonts; GSAP Standard No-Charge License for `gsap`; PostgreSQL License for Npgsql; Apache-2.0 for OpenTelemetry, xUnit, Playwright; Apache-2.0/MPL-2.0 for RabbitMQ.Client). Brand SVGs and screenshots are original project assets.
