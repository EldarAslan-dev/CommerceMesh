# CommerceMesh HTTP API

The Phase 01 contract is approved and was verified at `http://localhost:5080`. See [verification.md](verification.md) for the test results.

Public application paths start with `/api`. Send JSON in camel case with `Content-Type: application/json`. GUIDs are strings, timestamps are UTC ISO 8601, and enums use their declared string names. Monetary amounts are integer AZN minor units.

## Routes and permissions

| Method and gateway path | Access | Successful response |
| --- | --- | --- |
| `POST /api/auth/register` | Anonymous | `201` with a Customer token and profile |
| `POST /api/auth/login` | Anonymous | `200` with a token and profile |
| `GET /api/catalog/products?search=&page=&pageSize=` | Anonymous | `200` paginated active products |
| `GET /api/catalog/products/{id}` | Anonymous | `200` active product |
| `GET /api/ops/catalog/products?search=&page=&pageSize=` | Operator | `200` paginated products including inactive records |
| `POST /api/ops/catalog/products` | Operator | `201`, product and relative `Location` |
| `PUT /api/ops/catalog/products/{id}` | Operator | `200` updated product |
| `GET /api/ops/inventory?page=&pageSize=` | Operator | `200` paginated stock |
| `POST /api/ops/inventory/adjust` | Operator | `200` updated stock |
| `POST /api/orders` | Customer | `202` order ID, current status at acceptance, and total |
| `GET /api/orders/my?status=&page=&pageSize=` | Customer, own orders | `200` paginated order summaries |
| `GET /api/orders/{id}` | Customer, order owner | `200` order details |
| `GET /api/orders/{id}/timeline` | Customer, order owner | `200` order timeline |
| `GET /api/ops/sagas?state=&page=&pageSize=` | Operator | `200` paginated saga summaries |
| `GET /api/ops/sagas/{id}` | Operator | `200` saga detail by order ID |
| `POST /api/ops/sagas/{id}/retry` | Operator | `202` accepted recovery action |
| `GET /api/ops/events?orderId=&page=&pageSize=` | Operator | `200` paginated saga events |
| `GET /api/ops/services` | Operator | `200` observed service health |
| `GET /health/live`, `GET /health/ready` | Infrastructure | `200` when healthy. Readiness returns `503` if a required dependency is unavailable. |
| `GET /openapi/v1.json`, `GET /scalar/v1` | Development | OpenAPI JSON and Scalar documentation |
| `GET /docs/{catalog\|orders\|inventory\|payment}/openapi.json` | Development | Service-specific OpenAPI documents |

Send `Authorization: Bearer {{token}}` for Customer and Operator requests. A Customer can only read their own orders. Inventory, Orders, and Catalog enforce role policies themselves. Operator accounts come from Development seed configuration. Anonymous registration always grants the Customer role.

## Authentication

Register with `fullName`, `email`, and `password`. Log in with `email` and `password`. The full name is trimmed, email is validated and normalized for lookup, and registration enforces a length of 12–72 UTF-8 bytes for BCrypt with a minimum of 12 characters.

```json
{"fullName":"Example Customer","email":"customer@example.test","password":"{{customerPassword}}"}
```

```json
{"accessToken":"{{token}}","expiresAt":"2026-12-10T10:15:00Z","user":{"id":"f48e6979-1423-4d19-8f24-6316c29ab26f","fullName":"Example Customer","email":"customer@example.test","roles":["Customer"]}}
```

Tokens expire after 15 minutes. Duplicate registration returns `409`, and a failed login returns a generic `401`. Callers authenticate again after losing the in-memory token or after expiry.

## Catalog and stock

Operator product create accepts `sku`, `name`, `description`, `priceMinor` and optionally `isActive`, which defaults to true. Update requires `isActive` and the current `version` in addition to the other product fields. The assigned ID and currency are server-owned. SKU is normalized before the uniqueness check.

```json
{"sku":"MESH-009","name":"Desk organizer","description":"Small organizer with four compartments.","priceMinor":2190,"isActive":true}
```

A public product has `id`, `sku`, `name`, `description`, `priceMinor` and `currency`. The Operator projection adds `isActive`, `version`, `createdAt` and `updatedAt`. A duplicate SKU or stale version returns `409`. Public reads of inactive products return `404`.

For an existing stock row use its current version. To create the first row for an active catalog product, use a positive `delta` and `expectedVersion: 0`. Inventory verifies the product with Catalog before creating the row. Inventory writes the adjustment and its audit record in the same database transaction. A stale version returns `409`. An adjustment that would take available stock below zero returns `422`.

```json
{"productId":"10000000-0000-0000-0000-000000000001","delta":10,"reason":"Replenish demo stock","expectedVersion":1}
```

```json
{"productId":"10000000-0000-0000-0000-000000000001","availableQty":30,"reservedQty":0,"version":2}
```

## Checkout and recovery

Send an `Idempotency-Key` header with 1–100 visible ASCII characters for every checkout. The key is scoped to the Customer and checkout. Reusing it with the same canonical request returns the original acceptance result. Reusing it with a different canonical request returns `409` and code `idempotency_conflict`.

```json
{"lines":[{"productId":"10000000-0000-0000-0000-000000000001","quantity":2}],"sandboxPaymentScenario":"Success"}
```

```json
{"id":"c18381d5-5be4-4a01-9275-8af5cbd7a56b","status":"Pending","totalMinor":7980}
```

Checkout accepts up to 20 entries, each with quantity 1–99, and coalesces duplicate product IDs within the same per-product quantity limit. Catalog supplies active product names and prices before the order is saved, and Orders persists them on each line. Payment scenarios are `Success` and `Decline`. Order statuses are `Pending`, `StockReserved`, `Paid`, `Confirmed`, `Compensating` and `Failed`.

Poll the order or its timeline after acceptance. The timeline records durable event and transition history by sequence. The operator saga list filters by `AwaitingStock`, `AwaitingPayment`, `AwaitingCommit`, `Compensating`, `Confirmed` or `Failed`. To request a retry of recoverable work, send the version currently shown by the saga endpoint.

```json
{"reason":"Retry outstanding compensation after service recovery","expectedVersion":4}
```

A stale version or a saga in a state that cannot safely be retried returns `409`. Retry requests preserve the order ID and act on outstanding work.

## Pagination and errors

List responses use `{items,page,pageSize,totalCount}` with page 1, size 20 by default and a size limit of 100. Catalog search matches name or SKU case-insensitively and treats wildcard characters as text.

Errors use `application/problem+json` with `status`, `title`, `instance`, `traceId` and `code`. The `detail` field is included when the endpoint supplies a separate explanation. Validation errors include a field-to-messages `errors` object.

| Status | Code | Meaning |
| --- | --- | --- |
| `400` | `validation_error` | Missing or invalid inputs |
| `401` | `invalid_credentials` | Missing or invalid authentication |
| `403` | `forbidden` | Insufficient role |
| `404` | `not_found` | Unknown product, saga or inaccessible order |
| `409` | `conflict` | Duplicate, conflicting request, or stale version |
| `422` | `business_rule_violation` | Valid input rejected by a business invariant |
| `429` | `rate_limited` | Request limit exceeded |
| `503` | `unavailable` | Required dependency unavailable |
| `500` | `unexpected_error` | Generic server error with trace ID |

## Private Catalog lookup

Orders uses `POST /internal/catalog/prices` with `X-CommerceMesh-Service` and a bounded request of up to 20 distinct product IDs. Inventory uses the same route to validate new stock. A valid request returns `200` with active products matching the IDs. Missing or inactive products are omitted.

```json
{"productIds":["10000000-0000-0000-0000-000000000001"]}
```

```json
[{"productId":"10000000-0000-0000-0000-000000000001","name":"Desk lamp","priceMinor":3990,"currency":"AZN"}]
```

`POST /internal/inventory/seed` accepts `{"items":[{"productId":"10000000-0000-0000-0000-000000000001","quantity":30}]}` with the Inventory service credential. It returns `204` and preserves existing stock rows.
