# CommerceMesh frontend contract (Phase 02 baseline + Phase 04 redesign)

All application traffic uses the same-origin `/api` prefix. The Vite server forwards it to the Phase 01 gateway. Private calls use a 15-minute bearer held in memory and pass the gateway and downstream role checks. Auth profile comes from login or registration. Reauthentication is required after reload or expiry.

Phase 04 adds bilingual `en` (default) / `az` localization via `i18next` + `react-i18next` (persisted in `localStorage` under `commercemesh.locale`, no browser auto-detection), separates `/` into a dedicated editorial `HomePage` with scroll-driven saga storytelling and featured catalog discovery while keeping `/catalog` as the full searchable catalog, and preserves every verified Phase 01 backend route, payload, role guard, idempotency guarantee, and optimistic concurrency contract untouched.

| Screen | Role | Gateway call and input | Success projection | Important failures |
| --- | --- | --- | --- | --- |
| `/` (Home) | Public | `GET /api/catalog/products?page=1&pageSize=20` (featured discovery) | `200` page of active `id`, `sku`, `name`, `description`, `priceMinor`, `currency` | `400` invalid query, `503` unavailable |
| `/catalog` | Public | `GET /api/catalog/products` with `search`, `page`, `pageSize` | `200` page of active `id`, `sku`, `name`, `description`, `priceMinor`, `currency` | `400` invalid query, `503` unavailable |
| `/cart` | Public | `GET /api/catalog/products/{id}` for local product IDs and quantities | `200` active product, preview in minor units | `404` unavailable line, `503` retry |
| `/login` | Public | `POST /api/auth/login` with `email`, `password` | `200` `accessToken`, `expiresAt`, `user` with ID, name, email and roles | `400`, `401` generic credentials, `429` |
| `/register` | Public | `POST /api/auth/register` with `fullName`, `email`, `password` | `201` same envelope, Customer role | `400`, `409` duplicate, `429` |
| `/checkout` | Customer | `POST /api/orders` with `Idempotency-Key`, 1–20 `lines` of `productId` and `quantity` (1–99), `sandboxPaymentScenario` (`Success` or `Decline`) | `202` `id`, `status`, `totalMinor` | `400`, `409` conflicting key, `422` unavailable/invalid amount, `503` |
| `/orders` | Customer | `GET /api/orders/my` with `status`, `page`, `pageSize` | `200` page of `id`, `status`, `createdAt`, `totalMinor`, `currency` | `400`, `401`, `403` |
| `/orders/:id` | Customer owner | `GET /api/orders/{id}` and `GET /api/orders/{id}/timeline` with `page`, `pageSize` | `200` order snapshot with `lines` (`productId`, `nameSnapshot`, `unitPriceMinor`, `quantity`, `lineTotalMinor`) and paginated redacted events | `404` unknown or other owner |
| `/ops/sagas` | Operator | `GET /api/ops/sagas` with `state`, `page`, `pageSize` | `200` saga page | `400`, `401`, `403` |
| `/ops/sagas/:id` | Operator | `GET /api/ops/sagas/{id}`, `GET /api/ops/events?orderId={id}`, `POST /api/ops/sagas/{id}/retry` with `reason`, `expectedVersion` | `200` `orderId`, `step`, `status`, `deadlineAt`, `reservationId`, `paymentId`, `lastEventId`, `failureCode`, `version`, `awaitingRelease`, `awaitingRefund`. Retry returns `202` `orderId`, `version` | `404`, `409` stale version or outside compensation |
| `/ops/events` | Operator | `GET /api/ops/events` with optional exact GUID `orderId`, `page`, `pageSize` | `200` page of `orderId`, `sequence`, `type`, `createdAt`, `correlationId`, `eventId`, `reason` | `400` invalid GUID or bounds |
| `/ops/services` | Operator | `GET /api/ops/services` | `200` array of `service`, `status`, `observedAt` | Failed fetch marks prior observations stale |
| `/ops/catalog` | Operator | `GET /api/ops/catalog/products` with `search`, `page`, `pageSize`. `POST /api/ops/catalog/products`, `PUT /api/ops/catalog/products/{id}` with `sku`, `name`, `description`, `priceMinor`, `isActive`, and `version` on update | `200` page/update or `201` create. Product includes `isActive`, `version`, `createdAt`, `updatedAt` | `400`, `404`, `409` duplicate SKU or version |
| `/ops/inventory` | Operator | `GET /api/ops/inventory` with `page`, `pageSize`. `POST /api/ops/inventory/adjust` with `productId`, nonzero `delta`, `reason`, `expectedVersion` | `200` page/row of `productId`, `availableQty`, `reservedQty`, `version` | `400`, `404`, `409` version, `422` invalid balance, `503` Catalog unavailable |

Pages are one-based, size 20 by default and at most 100. Pages return `items`, `page`, `pageSize`, `totalCount`. The Orders API bounds the page number at 100000. JSON int64 values cross the client contract losslessly. Statuses and event types use exact backend wire codes mapped to localized display labels with raw fallback. Backend error text is never parsed; errors map strictly by `ProblemDetails` `code` and HTTP `status` with trace ID where available.

Only an order in active processing polls every two seconds. `Paid` waits for inventory commit. `Compensating` waits for the required release/refund acknowledgement. `202` is acceptance. Ambiguous checkout submissions reuse the original request and key. Operator writes require manual reconciliation, fresh versions and a deliberate resubmit on conflict.

Phase 04 preserves the approved Phase 01 baseline. The gateway exposes no saga age timestamp, transport payload or delivery history, order-to-OTLP link, uptime history, or direct Operator stock/product detail reads. All operator counters reflect real `totalCount` and current-page counts only. Backend extensions require separate approval.

Phase 06 uses the same endpoints and guards. The catalog's mobile sort applies to the current server page and compares prices in integer minor units. Search stays server-side. The public catalog exposes active listings, while stock availability is resolved by checkout and its existing inventory reservation workflow. Product detail sheets display the existing catalog record.
