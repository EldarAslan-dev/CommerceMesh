# CommerceMesh backend

CommerceMesh is a .NET 10 demo of checkout across four independently persisted services. A YARP gateway exposes the approved API on loopback in local Compose. Each service is an ASP.NET Core application with a separate PostgreSQL database and migration history. The messaging applications use source-linked transport code and independently compiled hosts. Contracts contains only versioned message DTOs and serialization.

| Service | Owns |
| --- | --- |
| Catalog | Product records, prices and internal active price lookup |
| Orders | Accounts, order snapshots, idempotency, saga state and timeline |
| Inventory | Stock balances, stock adjustments, reservations and cancellation records |
| PaymentSandbox | Deterministic simulated results, refunds and cancellation records |

```text
CommerceMesh.slnx
├── Gateway/
├── Services/
│   ├── Catalog/
│   ├── Orders/
│   ├── Inventory/
│   └── PaymentSandbox/
├── Contracts/V1/
├── Infrastructure/{Web,Persistence,Messaging,Containers}/
├── Tests/{UnitTests,IntegrationTests}/
├── docs/
└── compose.yaml
```

Each service has its own application, domain and persistence files, host entry point, Dockerfile and migration directory. Services with HTTP endpoints keep their controllers under `Api/`.

## Start locally

Use Docker Desktop in Linux container mode and the .NET 10 SDK for host builds and tests. Copy `.env.example` to `.env` and fill in the values. Generate distinct secrets. Use hexadecimal for PostgreSQL and RabbitMQ passwords and at least 32 bytes of key material for JWT and internal service keys. Use a synthetic Operator email and a 12–72 UTF-8 byte password. Compose passes each application its own database credentials. Database administration credentials are consumed by the database containers during initialization.

```powershell
Copy-Item .env.example .env
docker compose up -d --wait catalog-db orders-db inventory-db payment-db rabbitmq
docker compose exec -T rabbitmq sh /etc/rabbitmq/configure-commercemesh.sh
docker compose build
docker compose run --rm catalog --migrate --seed
docker compose run --rm orders --migrate --seed
docker compose run --rm inventory --migrate --seed
docker compose run --rm payment --migrate
docker compose up -d
Invoke-RestMethod http://localhost:5080/health/ready
```

Repeat the readiness request until it returns `200`. Migrations and seeds are explicit and can be run again. Catalog and Inventory seed matching fixed product IDs. Orders seeds an Operator only in Development. The sandbox charge accepts the test scenario `Success` or `Decline`. Gateway Development Scalar is available at `/scalar/v1`, and the private services' OpenAPI documents are exposed on the explicit Development routes `/docs/catalog/openapi.json`, `/docs/orders/openapi.json`, `/docs/inventory/openapi.json`, and `/docs/payment/openapi.json`. Production ingress requires direct HTTPS configuration. Local Compose uses HTTP on loopback.

Stop the local services with `docker compose stop`. PostgreSQL initialization reads credentials from environment at first initialization. Update existing service-user passwords deliberately when rotating credentials for an existing volume. The application DB users own their separate databases and have no cluster superuser, role creation, or database creation privilege.

## Checkout and recovery

Orders saves the Pending order, line snapshots, idempotency response, saga, and initial outbox messages in one PostgreSQL transaction after the bounded price lookup. Inventory locks relevant stock rows in a consistent order. Messaging consumers serialize work per order with a transaction-scoped PostgreSQL advisory lock. The inbox receipt, mutations and resulting outbox records commit together before RabbitMQ acknowledgement.

Each outgoing envelope has an event ID, type, version, UTC timestamp, order correlation ID, optional causation ID and payload. HTTP trace context is stored with the outbox entry and propagated in RabbitMQ trace headers. Configure an OTLP receiver with `OTEL_EXPORTER_OTLP_ENDPOINT` and, when needed, `OTEL_EXPORTER_OTLP_PROTOCOL`.

| v1 commands or events | Direction |
| --- | --- |
| `ReserveStock`, `CommitReservation`, `ReleaseReservation` | Orders → Inventory |
| `ChargeSandbox`, `RefundSandbox` | Orders → PaymentSandbox |
| `StockReserved`, `StockRejected`, `ReservationCommitted`, `ReservationCommitRejected`, `ReservationReleased` | Inventory → Orders |
| `PaymentSucceeded`, `PaymentFailed`, `PaymentRefunded` | PaymentSandbox → Orders |
| `OrderCreated` | Orders → orders event stream |

`ReservationReleased` can acknowledge a cancellation before a reservation exists. `PaymentRefunded` can acknowledge a fence before a charge exists, with a null payment ID and zero refunded amount. Once the fence exists, a delayed reserve, commit, or charge cannot restore the canceled side effect.

Publishers use a database lease, mandatory routing, persistent delivery and confirms. A failed publish is retried after 30 seconds, 2 minutes, and 10 minutes. An expired lease releases unfinished work after a process interruption. After the final failure the row remains in its database as DeadLetter. RabbitMQ quorum consumer queues cap failed deliveries and, with the Compose policy installed, transfer dead letters with at-least-once delivery. A crash after broker confirms or DB commit can repeat delivery. Event ID deduplication and per-order business keys prevent repeated effects.

The saga waits two minutes per step and retries up to three times. Stock rejection fails before payment. Decline releases stock. Success confirms after Inventory commits. On expiration or unresolved commit, Orders compensates. ReservationCommitRejected carries a bounded reason. Release and refund create durable cancellation records, including when the corresponding reserve or charge has yet to arrive. A delayed commit that won the stock transaction before compensation is reversed once. Orders waits for required release and refund acknowledgements before setting Failed. Deferred valid outcomes are persisted until their step is applicable. Retry uses the current saga version and remains limited to compensation.

### Maintenance

Use `docker compose run --rm <orders|inventory|payment> --replay-outbox <eventId>` to reset a dead-lettered outbox row. Use `--replay-inbox <eventId>` in the destination service for a consumer dead letter. Consumer replay searches the first 100 deliveries for the original ID, checks the inbox, publishes with a confirm, and acknowledges the dead letter after successful publish. Diagnose and correct the original cause before replay. Malformed messages that cannot be replayed unchanged require investigation. The Operator API can retry eligible compensation by order ID with `expectedVersion`.

See [API contract](api-contract.md), [data model](data-model.md) and [verification](verification.md).

## Dependency pins

Exact package versions are centralized in [Directory.Packages.props](../Directory.Packages.props) and resolved in each project lock file. NuGet metadata identifies ASP.NET Core, EF Core, YARP, Scalar, the Microsoft test SDK, and Testcontainers as MIT, Npgsql as PostgreSQL, RabbitMQ.Client as Apache-2.0 or MPL-2.0, and OpenTelemetry and xUnit as Apache-2.0. BCrypt.Net-Next uses MIT. [BCrypt license](https://raw.githubusercontent.com/BcryptNet/bcrypt.net/main/licence.txt)
