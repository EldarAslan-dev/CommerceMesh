# CommerceMesh data model

The approved Phase 01 model separates Catalog, Orders, Inventory and PaymentSandbox into independently migrated PostgreSQL databases. The gateway routes requests without storing domain data. Each service uses its own credentials, DbContext and migration history. Verification of actual migrations and constraints is recorded in [verification.md](verification.md).

## Relationships

```mermaid
erDiagram
    ACCOUNT ||--o{ ORDER : owns
    ORDER ||--|{ ORDER_LINE : contains
    ORDER ||--|| SAGA_STATE : tracks
    ORDER ||--o{ SAGA_EVENT : records
    ORDER ||--o{ PENDING_SAGA_EVENT : defers
    ORDER ||--o{ IDEMPOTENCY_RECORD : resolves
    RESERVATION ||--o{ RESERVATION_LINE : contains
    STOCK ||--o{ RESERVATION_LINE : allocates
    STOCK ||--o{ STOCK_ADJUSTMENT : records
    PAYMENT_ATTEMPT ||--o| REFUND : may_have
```

Each relationship above stays within a database. Product IDs in order lines and stock, order IDs in reservations and payment attempts, and operator IDs in stock adjustments are external reference values. Reservation and payment cancellation records use the external order ID as their key.

## Catalog

| Entity | Keys and constraints | Read or write supported |
| --- | --- | --- |
| Product | GUID PK, unique normalized SKU, nonnegative long `PriceMinor`, `Currency = AZN`, positive version. | `(CreatedAt DESC, Id)` serves Operator lists and `(IsActive, CreatedAt DESC, Id)` serves public lists. Product ID supports batch pricing. |

The product version is an optimistic concurrency token incremented on update. Inactive products no longer appear in customer lists or private pricing responses. Catalog owns eight synthetic seed products with IDs `10000000-0000-0000-0000-000000000001` through `10000000-0000-0000-0000-000000000008`. Explicit Development setup initializes matching stock through Inventory.

## Orders

| Entity | Keys and constraints | Read or write supported |
| --- | --- | --- |
| Account | GUID PK, unique normalized email, bounded name/email, BCrypt password hash, active flag and Customer/Operator role. | Authentication and actor ownership. |
| Order | GUID PK, local customer reference, derived nonnegative total in AZN, order status, UTC timestamps and version. | Customer lists ordered by creation time and ID, optional status filter. |
| OrderLine | Local order reference and external product ID unique per order. Name and price snapshot, 1–99 quantity and derived line total. | Retrieve the accepted order and rebuild the reserve request from persisted lines. |
| SagaState | Order ID PK and local reference, current step, deadline, version, retry and compensation progress, participant identifiers and failure code when known. | Index step and deadline to recover due work. Use order ID for lookups and the state version for operator retry. |
| IdempotencyRecord | Composite PK on customer ID and checkout key, canonical request hash and accepted order reference. | Resolve simultaneous or repeated checkout requests to the committed acceptance result. |
| SagaEvent | Composite PK on order ID and sequence, type, correlation ID and UTC timestamp. | Ascending order timeline. Index timestamp, order ID and sequence for bounded operator events. |
| PendingSagaEvent | Event ID PK, restricted order reference, occurrence time and JSONB envelope. | Index order ID, occurrence time and event ID for deterministic reconciliation. |

Order and saga versions protect transitions. Idempotency, the initial order and its line snapshots, the initial saga and outgoing reserve command commit together. A deferred message awaiting a plausible earlier transition has a durable representation, allowing reconciliation after restart.

## Inventory

| Entity | Keys and constraints | Read or write supported |
| --- | --- | --- |
| Stock | External product ID PK. Available and reserved quantities are nonnegative, and version is positive. | Lock stock rows by sorted product ID to reserve all requested units together. Validate version on operator adjustment. |
| Reservation | GUID PK and unique external order ID. State is `Reserved`, `Committed`, `Released` or `Rejected`. | Resolve repeated commands per order. Index active expiry reports by state, expiry time and ID. |
| ReservationLine | Composite PK on reservation and product IDs, positive quantity, local restricted references. | Locate every stock row affected by commit or release. |
| ReservationCancellation | External order ID PK and UTC creation time. | Release records cancellation even if reserve has not arrived. A delayed reserve cannot create a fresh allocation. |
| StockAdjustment | GUID PK, restricted local stock reference, nonzero delta, operator ID, reason and UTC timestamp. Unique product ID and resulting stock version. | Audit adjustments against the exact stock version written. |

A reserve moves units from available to reserved for all lines in one transaction. Commit deducts reserved units. Compensation releases reserved units or restores committed units exactly once. On expiry, Inventory reports a rejected commit so Orders can coordinate release and any refund.

## PaymentSandbox

| Entity | Keys and constraints | Read or write supported |
| --- | --- | --- |
| PaymentAttempt | GUID PK, unique external order ID, nonnegative amount, version, UTC timestamps. State is `Paid`, `Failed` or `Refunded`. | Deduplicate a simulated charge per order. |
| Refund | GUID PK, unique local payment ID with restricted delete, nonnegative amount and UTC creation time. | Record one refund per successfully charged payment. |
| PaymentCancellation | External order ID PK and UTC creation time. | Prevent an out-of-order charge from creating a new payment after cancellation. |

A completed compensation requires an acknowledgement from every participant with outstanding work. Acknowledgements can confirm that a durable cancellation left no outstanding allocation or charge.

## Inbox and outbox

Orders, Inventory and PaymentSandbox each store their own inbox and outbox rows. Catalog is a synchronous lookup participant and does not consume saga messages.

| Table | Keys and indexes | Purpose |
| --- | --- | --- |
| OutboxMessages | Event ID PK, versioned JSONB envelope, correlation ID, event timestamp, W3C trace context and bounded retry/lease metadata. Indexes on state, next attempt and lease expiry, and on correlation and timestamp. | Find due or abandoned work, publish with broker confirms, and locate messages for order-level reconciliation. |
| InboxMessages | Composite PK on consumer and event ID, UTC processing time. | A single durable receipt for each message and consumer. |

A message handler commits the inbox receipt, domain updates and outgoing messages in the same service database before acknowledging RabbitMQ. Broker retries and replays preserve message identity. Retrying a business operation preserves its order identifier, and participant state guards make repeated effects safe.
