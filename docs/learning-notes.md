# CommerceMesh — Engineering Learning Notes

These notes capture the core distributed-systems mechanics implemented in CommerceMesh, grounded directly in the verified codebase rather than generic microservices theory.

---

## 1. Core Engineering Invariant

**Invariant:** *An order must never reach `Confirmed` before Inventory commits its stock reservation, stock balances (`AvailableQty`, `ReservedQty`) must never go negative, and a failed or timed-out order must never settle to `Failed` while a reservation release or payment refund remains unacknowledged.*

- **What goes wrong without it:** Under network partitions or broker redeliveries, confirming immediately on `PaymentSucceeded` creates paid orders whose stock reservation already expired; releasing stock without a durable fence allows a delayed `ReserveStock` or `ChargeSandbox` command to recreate a phantom allocation or charge after failure; concurrent checkouts for the last unit oversell inventory.
- **How CommerceMesh enforces it:**
  - `InventoryRepository.LockStocksAsync` (`Services/Inventory/Persistence/InventoryRepository.cs`) locks every requested SKU in deterministic `ORDER BY "ProductId" FOR UPDATE` order inside a PostgreSQL transaction, eliminating multi-SKU deadlocks and preventing concurrent workers from overselling the last unit (`CM-07`).
  - `ReservationService` (`Services/Inventory/Application/ReservationService.cs`) performs all-or-none reservation and writes a `ReservationCancellation` row on `ReleaseReservation` even before a `ReserveStock` arrives; `PaymentService` (`Services/PaymentSandbox/Application/PaymentService.cs`) writes a matching `PaymentCancellation` row on `RefundSandbox`.
  - `SagaOrchestrator` (`Services/Orders/Application/SagaOrchestrator.cs`) requires `ReservationCommitted` matching `saga.ReservationId` before transitioning `Paid` -> `Confirmed`, and requires both `!saga.AwaitingRelease && !saga.AwaitingRefund` inside `FinishCompensation` before setting `Failed`.

---

## 2. Key Architectural Tradeoff

**Choice:** *Orchestrated Saga in `Orders` + independent PostgreSQL databases with transactional outbox/inbox — instead of choreography or distributed two-phase commit (2PC).*

- **Why this fits CommerceMesh:** Putting coordination in `SagaOrchestrator` (`Services/Orders/Application/SagaOrchestrator.cs`) keeps timeouts (`StepTimeout = 2 minutes`, `MaxRetries = 3`), compensation flags (`AwaitingRelease`, `AwaitingRefund`), deferred outcome reconciliation (`PendingSagaEvents`), and operator retry (`POST /api/ops/sagas/{id}/retry`) in one auditable state machine. Separating `catalog`, `orders`, `inventory`, and `payment` into four PostgreSQL instances with non-superuser owners preserves true service autonomy and avoids cross-database transaction locks.
- **Cost accepted:**
  - Eventual consistency is visible to callers: `POST /api/orders` returns `202 Accepted` (`Pending`), and the client polls `/api/orders/{id}` every 2 seconds until terminal state.
  - `Orders` becomes a coordination hub for checkout state and stores `OutboxMessages`, `InboxMessages`, `Sagas`, `SagaEvents`, and `PendingSagaEvents` alongside `Orders`.
  - Every participant must implement idempotent message handling and cancellation fences because RabbitMQ delivery plus outbox retries guarantee **at-least-once**, never exactly-once transport.

---

## 3. Real Failure Scenario & Recovery Mechanism

**Scenario:** *`PaymentSandbox` goes offline after stock is reserved, the saga exhausts step retries and enters `Compensating`, and a delayed `PaymentSucceeded` arrives while compensation is already underway (`CM-06`).*

1. Checkout commits `Order(Pending)`, `SagaState(AwaitingStock)`, `IdempotencyRecord`, and `ReserveStock` outbox rows atomically in `CheckoutService.CreateAsync` (`Services/Orders/Application/CheckoutService.cs`).
2. `Inventory` reserves stock (`StockReserved`), `Orders` transitions to `AwaitingPayment` and enqueues `ChargeSandbox`.
3. `PaymentSandbox` is unreachable. `SagaTimeoutWorker` calls `SagaOrchestrator.AdvanceExpiredAsync` when `DeadlineAt` passes, re-enqueuing `ChargeSandbox` up to `MaxRetries = 3` times (4 total attempts).
4. After the final timeout, `BeginCompensation` transitions the order to `Compensating` with `AwaitingRelease = true` and `AwaitingRefund = true`, enqueuing both `ReleaseReservation` and `RefundSandbox`.
5. `Inventory` processes `ReleaseReservation`, restores `AvailableQty`, inserts `ReservationCancellation`, and emits `ReservationReleased`. `Orders` clears `AwaitingRelease`, but **stays `Compensating`** because `AwaitingRefund` is still `true`.
6. A late `PaymentSucceeded` arrives while `saga.Step == SagaStep.Compensating`. Instead of confirming or ignoring it, `SagaOrchestrator.Apply` records `saga.PaymentId`, keeps `AwaitingRefund = true`, and enqueues `RefundSandbox` with the late event as causation.
7. Once `PaymentSandbox` recovers (and/or an Operator submits `POST /api/ops/sagas/{id}/retry` with the current `expectedVersion`), `PaymentService.RefundAsync` writes `PaymentCancellation` + `Refund`, marks `PaymentAttempt` as `Refunded`, and emits `PaymentRefunded`.
8. `Orders` clears `AwaitingRefund`, `FinishCompensation` sees both flags `false`, and only then transitions the order to `Failed`. Any subsequent duplicate `ChargeSandbox` hits `PaymentCancellation` and emits `PaymentRefunded` without recharging.

---

## 4. One Concrete Future Improvement

**Add a dedicated OTLP trace-correlation surface and structured dead-letter inspection workflow (building on the deferred extensions):**

Currently, `CM-09` proves W3C `traceparent`/`tracestate` flows across HTTP and RabbitMQ headers (`OutboxWorker` -> `InboxConsumer`), and dead-letter replay works safely via container CLI flags (`--replay-outbox`, `--replay-inbox` in `Infrastructure/Messaging/DeadLetterReplay.cs`). The highest-value next engineering step — once approved as a backend extension — would be persisting the originating `TraceId` on `SagaState`/`SagaEvent` (exposing a configurable trace-viewer link in `/ops/sagas/:id`) and adding an Operator-authenticated read-only dead-letter summary endpoint so operators can diagnose poisoned or expired outbox rows without shell access to containers.

---

## 5. Five Grounded Technical Interview Questions & Answers

### Q1. How do you guarantee a checkout API call never creates duplicate orders or loses its initial `ReserveStock` command if the process crashes right after saving?
**Answer:** `CheckoutService.CreateAsync` (`Services/Orders/Application/CheckoutService.cs`) validates and canonicalizes the request (`CheckoutRules.Normalize` + `CheckoutRules.Hash`), fetches authoritative active prices from `Catalog` via `POST /internal/catalog/prices`, and then writes `Order`, `OrderLine` snapshots, `SagaState`, the first `SagaEvent`, `IdempotencyRecord` (composite PK on `(CustomerId, Key)`), and the `OutboxMessages` rows (`OrderCreated`, `ReserveStock`) inside a **single `OrdersDbContext.SaveChangesAsync` transaction**.
- If the process crashes before commit, nothing is persisted and no message is sent.
- If it crashes after commit, `OutboxWorker<OrdersDbContext>` (`Infrastructure/Messaging/OutboxWorker.cs`) picks up the `Pending` outbox row on restart using `FOR UPDATE SKIP LOCKED` and a 30-second lease.
- If two concurrent requests race with the same `Idempotency-Key`, PostgreSQL raises `UniqueViolation` on `PK_IdempotencyRecords`; `CheckoutService` clears the change tracker and calls `ReplayAsync`, returning the original `202` response if `RequestHash` matches or `409` (`idempotency_conflict`) if the body differs (`CM-04`).

### Q2. How does `Inventory` prevent overselling the last unit when multiple `Inventory` workers process checkouts concurrently, and how do you avoid deadlocks on multi-item orders?
**Answer:** Inside `InboxConsumer<InventoryDbContext>.ProcessAsync` (`Infrastructure/Messaging/InboxConsumer.cs`), each order message runs in a PostgreSQL transaction serialized per order via `SELECT pg_advisory_xact_lock(hashtextextended(orderId, 0))` (`MessagingDbContext.LockOrderAsync`). When reserving stock in `ReservationService.ReserveAsync`, `InventoryRepository.LockStocksAsync` executes:
```sql
SELECT * FROM "Stock"
WHERE "ProductId" = ANY (@productIds)
ORDER BY "ProductId"
FOR UPDATE
```
Sorting by `ProductId` enforces a global lock acquisition order across all concurrent workers, preventing circular deadlocks on overlapping multi-SKU baskets. Only after locking every row does `ReservationService` check `stock.AvailableQty < line.Quantity`; if any SKU is short, the reservation is saved as `Rejected` with zero mutations (`CM-01`, `CM-07`).

### Q3. What happens if RabbitMQ delivers an event twice, or delivers `ReservationCommitted` out of order before `PaymentSucceeded`?
**Answer:** Every messaging consumer (`Orders`, `Inventory`, `PaymentSandbox`) enforces two layers of protection inside one database transaction:
1. **Transport-level deduplication (`InboxMessages`):** `InboxConsumer<T>` acquires the per-order transaction advisory lock, checks `(Consumer, EventId)` in `InboxMessages`, invokes `IEnvelopeHandler.HandleAsync`, inserts the `InboxMessage` row, commits PostgreSQL, and only then calls `BasicAckAsync`. Duplicate deliveries of the same `EventId` become no-ops before hitting domain code.
2. **Domain-level idempotency & deferred reconciliation:** Even if a retry generates a new `EventId`, `Reservations` and `PaymentAttempts` enforce unique `OrderId` constraints and state checks (`CM-04`). In `Orders`, if a structurally valid outcome (verified by `SagaOrchestrator.Validate`) arrives before its expected step — such as an early `ReservationCommitted` — `Apply` returns `false`, `HandleAsync` stores it durably in `PendingSagaEvents`, and `ReconcileAsync` replays deferred rows in `(OccurredAt, EventId)` order once the saga advances or enters compensation. Malformed outcomes fail `Validate`, throw `JsonException`, and are rejected with `requeue: false` to the quorum dead-letter queue (`CM-06`).

### Q4. Why did you add `ReservationCancellation` and `PaymentCancellation` tables instead of just updating `Reservation.State` or `PaymentAttempt.State`?
**Answer:** In asynchronous messaging, a `ReleaseReservation` or `RefundSandbox` command can arrive **before** the original `ReserveStock` or `ChargeSandbox` command (for example, after a timeout retry or broker reorder). If `Inventory` or `PaymentSandbox` saw "no row found" and simply acknowledged release/refund without persisting a tombstone, the delayed original command arriving seconds later would happily reserve stock or charge the order for an already-failed saga.
Writing `ReservationCancellation(OrderId)` in `ReservationService.ReleaseAsync` and `PaymentCancellation(OrderId)` in `PaymentService.RefundAsync` creates a durable **compensation fence**: both `ReserveAsync` and `ChargeAsync` check `HasCancellationAsync(orderId)` first and refuse to create new side effects after cancellation. Similarly, if a delayed `CommitReservation` beat compensation, `ReleaseAsync` inspects `wasCommitted` and restores the committed units once (`CM-06`).

### Q5. How are authentication, service-to-service boundaries, and frontend session security enforced without trusting the browser?
**Answer:** The YARP Gateway (`Gateway/GatewayRoutes.cs`) exposes an explicit route/method allowlist on `127.0.0.1:5080`, strips any client-supplied `X-CommerceMesh-Service` header via `RequestHeaderRemove`, and blocks `/internal/*` routes completely (returning `404`).
- Downstream services (`Catalog`, `Orders`, `Inventory`) independently validate JWT signature, issuer, audience, 15-minute expiry, and role claims (`Customer` vs. `Operator`); `Orders` additionally enforces `order.CustomerId == currentUserId`, returning `404` for other customers' orders (`CM-08`).
- Private endpoints (`POST /internal/catalog/prices`, `POST /internal/inventory/seed`) authenticate via `InternalAuthenticationHandler` using distinct service keys from `.env`.
- In the React client (`Client/src/app/providers/AuthProvider.tsx`), the bearer token lives strictly in memory (never `localStorage`/`sessionStorage`), TanStack Query keys are scoped per user and cleared on logout/expiry, route code-splitting runs `ProtectedRoute` and `RoleRoute` before lazy-importing operator chunks, and `lossless-json` preserves full PostgreSQL `int64` fidelity for minor-unit amounts and optimistic concurrency versions.

---

## 90-Second Live Demo Script

> **Prep before starting:** Ensure the Compose stack is healthy (`http://127.0.0.1:5080/health/ready` -> `200`), Vite is running at `http://127.0.0.1:5173`, and you have your local `.env` synthetic Operator credentials handy (do not display `.env` on screen).

- **0:00–0:15 — Problem & Architecture Framing:** Open the Pistachio Green storefront at `http://127.0.0.1:5173`. State the problem in one sentence: *"CommerceMesh separates Catalog, Orders, Inventory, and PaymentSandbox into four PostgreSQL databases behind a YARP gateway, using a RabbitMQ saga with outbox/inbox instead of a distributed lock."*
- **0:15–0:35 — Happy Path (`202` -> Eventual `Confirmed`):** Register a synthetic customer, add `MESH-001` (`Desk lamp`), go to `/checkout`, pick **Success**, and submit. Point out the immediate `202 Accepted` transition to `/orders/:id`, 2-second polling, and the exact event sequence: `OrderCreated` -> `StockReserved` -> `PaymentSucceeded` -> `ReservationCommitted` -> `Confirmed`.
- **0:35–0:55 — Failure Compensation (`Decline` -> `Released` -> `Failed`):** Place a second checkout with **Decline**. Show `PaymentFailed` triggering `Compensating`, waiting for `ReservationReleased` to return reserved stock to available, and only then marking `Failed`.
- **0:55–1:15 — Dark Forest Operator Console:** Log out, sign in as the seeded `Operator`, and open `/ops/sagas`. Open the declined saga to show durable step, version, and timeline; click into `/ops/events?orderId=<id>` to show correlation-filtered events; click `/ops/services` to show live readiness across all four services.
- **1:15–1:30 — Optional Resilience Proof & Closing:** Mention (or demonstrate if time allows) stopping `payment` with `docker compose stop payment` so an order waits safely at `StockReserved` and auto-recovers to `Confirmed` on `docker compose start payment` via the transactional outbox, then summarize the verified baseline: 37 automated tests (including 2-replica last-unit contention and 4-service OTLP tracing) and 135.37 kB optimized entry bundle.
