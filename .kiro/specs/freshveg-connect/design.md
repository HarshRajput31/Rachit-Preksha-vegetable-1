# Design Document

## Overview

FreshVeg Connect is a full-stack, role-based fresh-vegetable marketplace. Customers browse a catalog, place orders, and track them in real time; Operators manage inventory, fulfil orders, run a point-of-sale (POS) counter for walk-in customers, and communicate status updates. The platform persists all domain state in PostgreSQL (via Prisma), stores product media in Cloudinary, pushes live updates over Socket.IO, and secures access with JWT-based authentication and role-based authorization.

This document elaborates the concrete technical architecture that satisfies the approved requirements (`requirements.md`). It defines the system topology, the frontend and backend architectures, the **complete production-ready PostgreSQL database design** (the primary emphasis of this design), the Cloudinary and Socket.IO integrations, the authentication model, deployment and scalability plans, folder structure, API surface, and the correctness properties that guide testing.

### Design Goals

| Goal | Driven by | Design response |
| --- | --- | --- |
| Correct, race-free inventory reservation | Req 5.2, 5.4, 5.5, 8.5 | Atomic transactions with row-level locking + `CHECK` constraints on stock |
| Fast catalog reads at scale | Req 3.4, 11.1, 11.4 | Indexed/keyset pagination, trigram GIN search index, stateless API |
| Real-time updates within 2s | Req 7.2, 8.4, 9.2 | Socket.IO with Redis adapter backplane |
| Secure, role-scoped access | Req 1, 2, 13 | Short-lived access tokens, hashed refresh tokens, RBAC middleware |
| Auditable order lifecycle | Req 6.4, 14.3, 14.4 | `order_status_history` + append-only `audit_logs`, 12-month retention |
| Horizontal scalability | Req 12.1–12.3 | Stateless API instances, shared Postgres + Redis, load balancer |

### Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), React, TypeScript, Tailwind CSS, ShadCN UI |
| Backend | Node.js, Express.js, TypeScript |
| ORM / DB | Prisma + PostgreSQL 16 |
| Media | Cloudinary |
| Realtime | Socket.IO (+ Redis adapter) |
| Auth | JWT (access + refresh), bcrypt/argon2 password hashing |
| Cache / backplane | Redis |

---

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph Client
        WC[Web_Client<br/>Next.js 15 / React]
    end

    subgraph Edge
        LB[Load Balancer / Ingress<br/>TLS termination]
    end

    subgraph Application Tier - stateless, N instances
        API1[API_Service Instance<br/>Express + Socket.IO]
        API2[API_Service Instance<br/>Express + Socket.IO]
    end

    subgraph Shared Services
        RDS[(PostgreSQL 16<br/>Prisma)]
        REDIS[(Redis<br/>Socket.IO backplane + rate limit)]
        CLD[Cloudinary<br/>Media_Service]
    end

    WC -->|HTTPS REST| LB
    WC -->|WSS Socket.IO| LB
    LB --> API1
    LB --> API2
    API1 --> RDS
    API2 --> RDS
    API1 <-->|pub/sub| REDIS
    API2 <-->|pub/sub| REDIS
    API1 -->|signed uploads / admin API| CLD
    WC -->|optimized image fetch| CLD
```

The browser talks to a load balancer that terminates TLS (Req 13.1) and fans out to any of N stateless API instances (Req 12.1, 12.3). All instances share one PostgreSQL database and one Redis cluster. Socket.IO uses the Redis adapter as a backplane so an event emitted on one instance reaches clients connected to any instance (Req 12.2). Product images are uploaded through the API to Cloudinary and served directly from Cloudinary's CDN to the client.

### Request Flow Patterns

**Catalog read (REST):** `Web_Client → LB → API_Service → Prisma → PostgreSQL` with index-served queries (Req 11.1, 11.4).

**Order placement (REST + transaction):** `Web_Client → API_Service → Prisma transaction (validate stock, reserve, compute total, persist) → emit notification/order events via Redis → Socket.IO`.

**Live tracking (WebSocket):** `Web_Client opens room scoped to user → status transition → API persists + emits to user's room through Redis backplane → all the user's connected sockets receive event`.

### Layered Architecture (Backend)

```mermaid
graph LR
    R[Routes / Controllers] --> M[Middleware<br/>auth, RBAC, validation, rate limit]
    M --> S[Service Layer<br/>business logic]
    S --> RP[Repository Layer<br/>Prisma]
    S --> RT[Realtime Emitter]
    S --> MED[Media Adapter<br/>Cloudinary]
    RP --> DB[(PostgreSQL)]
    RT --> RED[(Redis)]
    MED --> CLD[Cloudinary]
```

The service layer holds all domain logic (order totals, reservation, status-transition rules, availability derivation) and is the unit covered by property-based tests. Repositories isolate Prisma access so the logic layer stays pure and testable.

---

## Components and Interfaces

### Frontend Architecture (Web_Client)

The Next.js 15 App Router app is split into a customer-facing area and an operator (admin) console.

- **Rendering strategy:** Catalog pages use Server Components with streaming + ISR-style caching for fast above-the-fold render (Req 11.3). Authenticated, mutating views (cart, order tracking, admin) are Client Components.
- **State & data fetching:** TanStack Query for server-state caching, optimistic updates, and refetch-on-reconnect (supports Req 7.4: on socket reconnect, re-fetch authoritative order status). React Context holds the auth session (access token in memory, refresh handled via httpOnly cookie).
- **UI system:** Tailwind + ShadCN UI components for consistent, accessible primitives.
- **Realtime:** A single Socket.IO client wrapper subscribes to the user's room and invalidates the relevant TanStack Query caches when `order:update`, `stock:update`, or `notification:new` events arrive.

Key frontend modules:

| Module | Responsibility |
| --- | --- |
| `auth/` | Login/register forms, session provider, token refresh |
| `catalog/` | Product grid, category filter, search, pagination |
| `orders/` | Cart, checkout, order list, live tracking view |
| `admin/` | Inventory CRUD, image upload, order fulfilment board, POS counter |
| `notifications/` | Notification bell, list, read toggling |
| `realtime/` | Socket.IO client, room subscription, cache invalidation |

### Backend Architecture (API_Service)

Express app organized by domain modules; each module exposes a router, a controller, a service, and a repository.

| Service | Responsibilities | Key Requirements |
| --- | --- | --- |
| `AuthService` | Registration, login, token issue/refresh/revoke, password change | 1, 2, 10.4, 13.2, 13.5 |
| `CatalogService` | List/filter/search/paginate products, derive availability | 3, 11.4 |
| `ProductService` | Operator product CRUD, image association | 4, 8.1 |
| `InventoryService` | Stock updates, low-stock detection, reservation/release | 5.4, 5.5, 6.3, 8 |
| `OrderService` | Order creation (transactional), total calc, lifecycle transitions | 5, 6 |
| `NotificationService` | Create, list (newest-first), mark-read | 9 |
| `MediaService` | Cloudinary upload/delete, signed params, validation | 4 |
| `RealtimeService` | Emit order/stock/notification events to scoped rooms | 7, 8.4, 9.2, 12.2 |
| `AuditService` | Append audit entries, structured logging | 14 |

#### Core Service Interfaces (TypeScript)

```typescript
interface OrderService {
  placeOrder(customerId: string, lines: OrderLineInput[]): Promise<Order>;
  transitionStatus(operatorId: string, orderId: string, next: OrderStatus): Promise<Order>;
  cancelOrder(operatorId: string, orderId: string): Promise<Order>;
  getOrderForCustomer(customerId: string, orderId: string): Promise<Order>;
}

interface InventoryService {
  reserve(tx: PrismaTx, productId: string, quantityKg: Decimal): Promise<void>;
  release(tx: PrismaTx, productId: string, quantityKg: Decimal): Promise<void>;
  setStock(productId: string, stockKg: Decimal): Promise<InventoryRecord>;
  deriveAvailability(stockKg: Decimal, thresholdKg: Decimal): AvailabilityStatus;
}

// Pure, side-effect-free helpers (primary PBT targets)
function calculateOrderTotal(lines: PricedLine[]): Decimal;
function isValidTransition(from: OrderStatus, to: OrderStatus): boolean;
function deriveAvailability(stockKg: Decimal, thresholdKg: Decimal): AvailabilityStatus;
```

### Cloudinary Architecture (Media_Service)

```mermaid
sequenceDiagram
    participant Op as Operator (Web_Client)
    participant API as API_Service
    participant CLD as Cloudinary
    participant DB as PostgreSQL

    Op->>API: POST /products/:id/images (multipart)
    API->>API: Validate size <=5MB & type in {jpeg,png,webp}
    alt invalid
        API-->>Op: 422 validation error
    else valid
        API->>CLD: upload (server-side, signed)
        alt Cloudinary down
            CLD-->>API: error
            API-->>Op: 502 + NO product/attachment row created
        else success
            CLD-->>API: { public_id, secure_url, ... }
            API->>DB: INSERT attachment row
            API-->>Op: 201 media reference
        end
    end
```

- Uploads are **server-side and signed** so secrets never reach the browser. Validation (Req 4.2) runs before upload.
- The DB `attachments` row is created **only after** a successful Cloudinary response (Req 4.5 — no product references a missing image).
- Display variants use Cloudinary transformation URLs (`f_auto,q_auto,w_<context>`) so each context gets a size-optimized image (Req 4.3).
- Product deletion triggers Cloudinary asset deletion for every associated `public_id` (Req 4.4), then DB cascade removes the rows.

### Socket.IO Architecture (Realtime_Service)

```mermaid
graph TB
    subgraph API Instance A
        IOA[Socket.IO Server]
    end
    subgraph API Instance B
        IOB[Socket.IO Server]
    end
    REDIS[(Redis Pub/Sub Adapter)]
    IOA <--> REDIS
    IOB <--> REDIS
    C1[Customer socket] --> IOA
    C2[Operator socket] --> IOB
```

- **Authentication:** Socket handshake carries the access token; the connection is rejected if invalid (Req 2.5 analog for sockets).
- **Rooms:** Each user joins `user:{userId}`. Order tracking subscribes to `order:{orderId}` only after the server verifies ownership (Req 7.3). Operators join `operators` for stock events (Req 8.4).
- **Backplane:** The Redis adapter ensures events emitted from any instance reach the right room regardless of which instance holds the socket (Req 12.2).
- **Events:** `order:update`, `stock:update`, `notification:new`, delivered within 2 seconds (Req 7.2, 8.4, 9.2).
- **Resilience:** Persistence is authoritative; sockets are best-effort. On reconnect the client re-fetches via REST (Req 7.4), and transitions are always persisted even with no live connection (Req 7.5, 9.5).

### Authentication Architecture (JWT)

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth_Service
    participant DB as PostgreSQL

    C->>A: POST /auth/login (email, password)
    A->>DB: lookup user, verify hash
    A->>DB: store hashed refresh token
    A-->>C: access token (15m, in body) + refresh token (httpOnly cookie)
    Note over C,A: access token used as Bearer on API calls
    C->>A: POST /auth/refresh (cookie)
    A->>DB: validate refresh token hash + not revoked + not expired
    A-->>C: new access token
    C->>A: POST /auth/logout
    A->>DB: set revoked_at on refresh token
```

- **Access token:** JWT, 15-minute expiry (Req 1.5), signed with rotating secret; carries `sub` (userId) and `role`.
- **Refresh token:** Opaque high-entropy string; only its **hash** is stored (Req 13.6), with `expires_at` and `revoked_at`. Logout (Req 1.8) and password change (Req 10.4) revoke tokens.
- **RBAC:** `requireAuth` middleware verifies the access token; `requireRole('OPERATOR')` guards operator-only endpoints (Req 2.2, 2.3); ownership checks guard customer resources (Req 2.4).
- **Rate limiting:** Redis-backed limiter caps auth attempts at 100 per source per 15-minute window (Req 13.5).

---

## Data Models

> This is the authoritative, production-ready PostgreSQL design. All money values use `NUMERIC(12,2)`; all weight (kilogram) values use `NUMERIC(10,3)` to support gram-level precision; all surrogate keys are UUID v4 (`gen_random_uuid()` from `pgcrypto`). Timestamps are `TIMESTAMPTZ` defaulting to `now()`.

### Naming Reconciliation (Requirements ↔ Schema)

| Requirements entity | Schema table(s) | Notes |
| --- | --- | --- |
| Product | `products` | "Vegetables" in product terms; catalog data |
| Inventory_Record | `inventory_records` | 1:1 with product; volatile stock split out to reduce catalog lock contention |
| Order | `orders` | Online customer orders |
| Order line | `order_items` | One row per product per order |
| Order_Status history | `order_status_history` | "Order Tracking" — one row per transition |
| Notification | `notifications` | With read state |
| Media reference | `attachments` | Cloudinary references |
| Audit entry | `audit_logs` | Append-only, 12-month retention |
| (POS, walk-in) | `pos_sales`, `pos_sale_items` | Counter sales drawing on same inventory |
| (Refresh credential) | `refresh_tokens` | Hashed, revocable |

### Enumerated Types

```sql
CREATE TYPE role AS ENUM ('CUSTOMER', 'OPERATOR');
CREATE TYPE order_status AS ENUM (
  'PENDING', 'APPROVED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
);
CREATE TYPE availability_status AS ENUM ('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK');
CREATE TYPE freshness_grade AS ENUM ('PREMIUM', 'STANDARD', 'ECONOMY');
CREATE TYPE notification_type AS ENUM ('ORDER_STATUS', 'STOCK_ALERT', 'SYSTEM');
CREATE TYPE payment_method AS ENUM ('CASH', 'CARD', 'UPI');
CREATE TYPE audit_action AS ENUM (
  'ORDER_CREATED', 'ORDER_STATUS_CHANGED', 'ORDER_CANCELLED',
  'INVENTORY_UPDATED', 'PRODUCT_CREATED', 'PRODUCT_DELETED',
  'AUTH_LOGIN', 'AUTH_LOGOUT', 'POS_SALE_RECORDED'
);
```

### Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "has"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ POS_SALES : "operates"
    USERS ||--o{ ORDER_STATUS_HISTORY : "acts on"
    USERS ||--o{ AUDIT_LOGS : "actor"

    PRODUCTS ||--|| INVENTORY_RECORDS : "has stock"
    PRODUCTS ||--o{ ATTACHMENTS : "has images"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered in"
    PRODUCTS ||--o{ POS_SALE_ITEMS : "sold in"

    ORDERS ||--o{ ORDER_ITEMS : "contains"
    ORDERS ||--o{ ORDER_STATUS_HISTORY : "tracked by"
    ORDERS ||--o{ NOTIFICATIONS : "subject of"

    POS_SALES ||--o{ POS_SALE_ITEMS : "contains"

    USERS {
        uuid id PK
        citext email UK
        text password_hash
        role role
        varchar full_name
        varchar phone
        text delivery_address
        timestamptz created_at
        timestamptz updated_at
    }
    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }
    PRODUCTS {
        uuid id PK
        varchar name
        varchar category
        numeric price_per_kg
        freshness_grade freshness_grade
        availability_status availability_status
        text description
        boolean is_deleted
        timestamptz created_at
        timestamptz updated_at
    }
    INVENTORY_RECORDS {
        uuid id PK
        uuid product_id FK,UK
        numeric stock_kg
        numeric reserved_kg
        numeric low_stock_threshold_kg
        integer version
        timestamptz updated_at
    }
    ATTACHMENTS {
        uuid id PK
        uuid product_id FK
        text cloudinary_public_id UK
        text secure_url
        varchar format
        integer bytes
        integer width
        integer height
        boolean is_primary
        integer position
        timestamptz created_at
    }
    ORDERS {
        uuid id PK
        varchar order_number UK
        uuid customer_id FK
        order_status status
        numeric total_amount
        text delivery_address
        timestamptz placed_at
        timestamptz updated_at
    }
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        numeric quantity_kg
        numeric unit_price_per_kg
        numeric line_total
    }
    ORDER_STATUS_HISTORY {
        uuid id PK
        uuid order_id FK
        order_status from_status
        order_status to_status
        uuid changed_by FK
        text note
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        notification_type type
        varchar title
        text body
        uuid order_id FK
        boolean is_read
        timestamptz read_at
        timestamptz created_at
    }
    POS_SALES {
        uuid id PK
        varchar sale_number UK
        uuid operator_id FK
        numeric total_amount
        payment_method payment_method
        timestamptz created_at
    }
    POS_SALE_ITEMS {
        uuid id PK
        uuid pos_sale_id FK
        uuid product_id FK
        numeric quantity_kg
        numeric unit_price_per_kg
        numeric line_total
    }
    AUDIT_LOGS {
        bigserial id PK
        uuid actor_id FK
        audit_action action
        varchar entity_type
        uuid entity_id
        uuid correlation_id
        jsonb metadata
        timestamptz created_at
    }
```

### Relationship Summary

| Relationship | Type | Mechanism |
| --- | --- | --- |
| Product ↔ Inventory_Record | 1:1 | `inventory_records.product_id` UNIQUE FK |
| Product → Attachments | 1:N | `attachments.product_id` FK |
| User → Orders | 1:N | `orders.customer_id` FK |
| Order → Order_Items | 1:N | `order_items.order_id` FK |
| Product ↔ Order (line) | N:M | resolved via `order_items` join table (carries qty + price snapshot) |
| Order → Status history | 1:N | `order_status_history.order_id` FK |
| User → Notifications | 1:N | `notifications.user_id` FK |
| Operator → POS_Sales | 1:N | `pos_sales.operator_id` FK |
| POS_Sale → POS_Sale_Items | 1:N | `pos_sale_items.pos_sale_id` FK |
| Product ↔ POS_Sale (line) | N:M | resolved via `pos_sale_items` join table |
| User → Refresh_Tokens | 1:N | `refresh_tokens.user_id` FK |

### Table Structures (DDL)

#### users

```sql
CREATE TABLE users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email            CITEXT NOT NULL,
  password_hash    TEXT NOT NULL,
  role             role NOT NULL DEFAULT 'CUSTOMER',
  full_name        VARCHAR(120),
  phone            VARCHAR(20),
  delivery_address TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_users_email UNIQUE (email)
);
```
`CITEXT` gives case-insensitive uniqueness so `Foo@x.com` and `foo@x.com` collide (Req 1.2, 10.3). Password stored only as a salted hash (Req 1.1, 13.2); never returned by the API (Req 10.1, 13.6 — enforced at the serialization layer).

#### refresh_tokens

```sql
CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_refresh_token_hash UNIQUE (token_hash)
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id) WHERE revoked_at IS NULL;
```
Only the hash of the refresh token is persisted (Req 13.6). A token is valid iff `revoked_at IS NULL AND expires_at > now()` (Req 1.6, 1.7). Logout and password change set `revoked_at` (Req 1.8, 10.4).

#### products

```sql
CREATE TABLE products (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                VARCHAR(120) NOT NULL,
  category            VARCHAR(60) NOT NULL,
  price_per_kg        NUMERIC(10,2) NOT NULL,
  freshness_grade     freshness_grade NOT NULL DEFAULT 'STANDARD',
  availability_status availability_status NOT NULL DEFAULT 'OUT_OF_STOCK',
  description         TEXT,
  is_deleted          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_products_price_positive CHECK (price_per_kg > 0)
);
```
`availability_status` is **derived** from inventory (Req 3.5, 8.3) but **persisted** here so the catalog query needs no join to filter/sort by availability (Req 11.4). It is kept consistent by the inventory service inside the same transaction that mutates stock. `is_deleted` enables soft delete so historical orders keep their product reference.

#### inventory_records

```sql
CREATE TABLE inventory_records (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id             UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
  stock_kg               NUMERIC(10,3) NOT NULL DEFAULT 0,
  reserved_kg            NUMERIC(10,3) NOT NULL DEFAULT 0,
  low_stock_threshold_kg NUMERIC(10,3) NOT NULL DEFAULT 100,
  version                INTEGER NOT NULL DEFAULT 0,
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_inventory_product UNIQUE (product_id),
  CONSTRAINT chk_stock_nonneg     CHECK (stock_kg >= 0),
  CONSTRAINT chk_reserved_nonneg  CHECK (reserved_kg >= 0),
  CONSTRAINT chk_threshold_nonneg CHECK (low_stock_threshold_kg >= 0),
  CONSTRAINT chk_reserved_le_stock CHECK (reserved_kg <= stock_kg)
);
```
**Available** quantity = `stock_kg - reserved_kg`. The `CHECK (stock_kg >= 0)` guarantees stock can never go negative at the database level (Req 8.5), and `chk_reserved_le_stock` guarantees you can never reserve more than exists (Req 5.2). `version` supports optimistic concurrency; reservation uses `SELECT ... FOR UPDATE` row locks for atomicity (Req 5.4). Threshold defaults to 100 kg (Req 8.3).

#### attachments

```sql
CREATE TABLE attachments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id           UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
  cloudinary_public_id TEXT NOT NULL,
  secure_url           TEXT NOT NULL,
  format               VARCHAR(10),
  bytes                INTEGER,
  width                INTEGER,
  height               INTEGER,
  is_primary           BOOLEAN NOT NULL DEFAULT FALSE,
  position             INTEGER NOT NULL DEFAULT 0,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_attachment_public_id UNIQUE (cloudinary_public_id),
  CONSTRAINT chk_attachment_bytes CHECK (bytes IS NULL OR bytes <= 5242880)
);
CREATE UNIQUE INDEX uq_one_primary_image_per_product
  ON attachments (product_id) WHERE is_primary = TRUE;
```
Rows are created only after a successful Cloudinary upload (Req 4.5). The partial unique index enforces at most one primary image per product. `ON DELETE CASCADE` removes rows when a product is deleted, after the service deletes the Cloudinary assets (Req 4.4). The `bytes` CHECK mirrors the 5 MB rule (Req 4.2).

#### orders

```sql
CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     VARCHAR(20) NOT NULL,
  customer_id      UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  status           order_status NOT NULL DEFAULT 'PENDING',
  total_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_address TEXT NOT NULL,
  placed_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_order_number       UNIQUE (order_number),
  CONSTRAINT chk_order_total_nonneg CHECK (total_amount >= 0)
);
```
`ON DELETE RESTRICT` on `customer_id` prevents deleting a user with order history (audit/retention integrity, Req 14.4). `delivery_address` is snapshotted at order time so later profile edits don't rewrite history. New orders start `PENDING` (Req 5.1).

#### order_items

```sql
CREATE TABLE order_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  product_id        UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  quantity_kg       NUMERIC(10,3) NOT NULL,
  unit_price_per_kg NUMERIC(10,2) NOT NULL,
  line_total        NUMERIC(12,2) NOT NULL,
  CONSTRAINT uq_order_product       UNIQUE (order_id, product_id),
  CONSTRAINT chk_item_qty_positive  CHECK (quantity_kg > 0),
  CONSTRAINT chk_item_price_nonneg  CHECK (unit_price_per_kg >= 0),
  CONSTRAINT chk_item_total_calc    CHECK (line_total = round(quantity_kg * unit_price_per_kg, 2))
);
```
`unit_price_per_kg` is a **price snapshot** taken at order time so the order total is reproducible even after the product price changes (Req 5.3). The `chk_item_total_calc` CHECK enforces the line-total formula at the DB level. `UNIQUE (order_id, product_id)` collapses duplicate lines for the same product. `ON DELETE RESTRICT` on `product_id` protects historical lines.

#### order_status_history (Order Tracking)

```sql
CREATE TABLE order_status_history (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  from_status order_status,
  to_status   order_status NOT NULL,
  changed_by  UUID REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_status_history_order ON order_status_history (order_id, created_at);
```
One row per transition records the timestamp (Req 6.4) and the acting user (Req 14.3). `from_status` is NULL for the initial PENDING creation event. `changed_by` uses `ON DELETE SET NULL` to preserve history if an operator account is removed.

#### notifications

```sql
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  type       notification_type NOT NULL,
  title      VARCHAR(160) NOT NULL,
  body       TEXT,
  order_id   UUID REFERENCES orders(id) ON DELETE SET NULL ON UPDATE CASCADE,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (user_id) WHERE is_read = FALSE;
```
Notifications persist regardless of connection state (Req 9.5). The `(user_id, created_at DESC)` index serves the newest-first listing (Req 9.3); the partial index speeds unread counts. `read_at` is set when marked read (Req 9.4).

#### pos_sales & pos_sale_items (walk-in counter)

```sql
CREATE TABLE pos_sales (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_number   VARCHAR(20) NOT NULL,
  operator_id   UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  total_amount  NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method payment_method NOT NULL DEFAULT 'CASH',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_sale_number UNIQUE (sale_number),
  CONSTRAINT chk_pos_total_nonneg CHECK (total_amount >= 0)
);

CREATE TABLE pos_sale_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pos_sale_id       UUID NOT NULL REFERENCES pos_sales(id) ON DELETE CASCADE ON UPDATE CASCADE,
  product_id        UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  quantity_kg       NUMERIC(10,3) NOT NULL,
  unit_price_per_kg NUMERIC(10,2) NOT NULL,
  line_total        NUMERIC(12,2) NOT NULL,
  CONSTRAINT chk_pos_item_qty_positive CHECK (quantity_kg > 0),
  CONSTRAINT chk_pos_item_total_calc   CHECK (line_total = round(quantity_kg * unit_price_per_kg, 2))
);
```
POS sales are recorded **separately** from online orders but **deduct from the same `inventory_records`**. Because a counter sale is immediate (no fulfilment lifecycle), it decrements `stock_kg` directly within an atomic transaction rather than using the `reserved_kg` reservation path. This keeps a single source of truth for stock across both channels while keeping their records distinct.

#### audit_logs

```sql
CREATE TABLE audit_logs (
  id             BIGSERIAL PRIMARY KEY,
  actor_id       UUID REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  action         audit_action NOT NULL,
  entity_type    VARCHAR(40) NOT NULL,
  entity_id      UUID,
  correlation_id UUID,
  metadata       JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_logs (created_at);
```
Append-only. `BIGSERIAL` suits high write volume. A retention job (or monthly partitioning by `created_at`) keeps at least 12 months (Req 14.4). `correlation_id` ties an audit entry to its structured log line (Req 14.2). Order-status transitions write an `ORDER_STATUS_CHANGED` entry with actor and timestamp (Req 14.3).

### Indexing Strategy

| Index | Table | Type | Purpose / Requirement |
| --- | --- | --- | --- |
| `uq_users_email` | users | B-tree (CITEXT unique) | Case-insensitive uniqueness & login lookup (1.2, 10.3) |
| `idx_products_category_avail` | products | Composite B-tree `(category, availability_status)` | Category filter + availability sort (3.2, 11.4) |
| `idx_products_name_trgm` | products | **GIN (`gin_trgm_ops`)** on `name` | Case-insensitive substring search `name ILIKE '%term%'` (3.3) |
| `idx_products_active` | products | Partial B-tree `WHERE is_deleted = FALSE` | Exclude soft-deleted rows cheaply |
| `idx_products_created_id` | products | Composite `(created_at DESC, id)` | Stable keyset pagination, page size 20 (3.4, 11.1) |
| `uq_inventory_product` | inventory_records | Unique B-tree | Enforce 1:1, fast stock lookup (5.4) |
| `idx_orders_customer` | orders | Composite `(customer_id, placed_at DESC)` | Customer order history & ownership filter (2.4) |
| `idx_orders_status` | orders | B-tree `(status)` | Operator fulfilment board filtering (6) |
| `idx_status_history_order` | order_status_history | Composite `(order_id, created_at)` | Tracking timeline (6.4, 7.5) |
| `idx_notifications_user_created` | notifications | Composite `(user_id, created_at DESC)` | Newest-first listing (9.3) |
| `idx_notifications_unread` | notifications | Partial `WHERE is_read = FALSE` | Unread badge counts (9.4) |
| `idx_attachments_product` | attachments | B-tree `(product_id)` | Image lookup per product (3.1, 4) |
| `idx_audit_entity` / `idx_audit_created` | audit_logs | B-tree | Audit retrieval & retention sweep (14) |

Required extensions: `pgcrypto` (UUIDs), `citext` (case-insensitive email), `pg_trgm` (trigram search index).

### Prisma Schema Representation

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [pgcrypto, citext, pg_trgm]
}

enum Role { CUSTOMER OPERATOR }
enum OrderStatus { PENDING APPROVED PREPARING OUT_FOR_DELIVERY DELIVERED CANCELLED }
enum AvailabilityStatus { IN_STOCK LOW_STOCK OUT_OF_STOCK }
enum FreshnessGrade { PREMIUM STANDARD ECONOMY }
enum NotificationType { ORDER_STATUS STOCK_ALERT SYSTEM }
enum PaymentMethod { CASH CARD UPI }
enum AuditAction {
  ORDER_CREATED ORDER_STATUS_CHANGED ORDER_CANCELLED
  INVENTORY_UPDATED PRODUCT_CREATED PRODUCT_DELETED
  AUTH_LOGIN AUTH_LOGOUT POS_SALE_RECORDED
}

model User {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  email           String    @unique @db.Citext
  passwordHash    String    @map("password_hash")
  role            Role      @default(CUSTOMER)
  fullName        String?   @map("full_name") @db.VarChar(120)
  phone           String?   @db.VarChar(20)
  deliveryAddress String?   @map("delivery_address")
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt       DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  refreshTokens   RefreshToken[]
  orders          Order[]
  notifications   Notification[]
  posSales        PosSale[]
  statusChanges   OrderStatusHistory[]
  auditLogs       AuditLog[]

  @@map("users")
}

model RefreshToken {
  id         String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId     String    @map("user_id") @db.Uuid
  tokenHash  String    @unique @map("token_hash")
  expiresAt  DateTime  @map("expires_at") @db.Timestamptz
  revokedAt  DateTime? @map("revoked_at") @db.Timestamptz
  createdAt  DateTime  @default(now()) @map("created_at") @db.Timestamptz
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}

model Product {
  id                 String             @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  name               String             @db.VarChar(120)
  category           String             @db.VarChar(60)
  pricePerKg         Decimal            @map("price_per_kg") @db.Decimal(10, 2)
  freshnessGrade     FreshnessGrade     @default(STANDARD) @map("freshness_grade")
  availabilityStatus AvailabilityStatus @default(OUT_OF_STOCK) @map("availability_status")
  description        String?
  isDeleted          Boolean            @default(false) @map("is_deleted")
  createdAt          DateTime           @default(now()) @map("created_at") @db.Timestamptz
  updatedAt          DateTime           @updatedAt @map("updated_at") @db.Timestamptz

  inventory          InventoryRecord?
  attachments        Attachment[]
  orderItems         OrderItem[]
  posSaleItems       PosSaleItem[]

  @@index([category, availabilityStatus])
  @@index([createdAt, id])
  @@map("products")
}

model InventoryRecord {
  id                  String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  productId           String   @unique @map("product_id") @db.Uuid
  stockKg             Decimal  @default(0) @map("stock_kg") @db.Decimal(10, 3)
  reservedKg          Decimal  @default(0) @map("reserved_kg") @db.Decimal(10, 3)
  lowStockThresholdKg Decimal  @default(100) @map("low_stock_threshold_kg") @db.Decimal(10, 3)
  version             Int      @default(0)
  updatedAt           DateTime @updatedAt @map("updated_at") @db.Timestamptz
  product             Product  @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@map("inventory_records")
}

model Attachment {
  id                 String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  productId          String   @map("product_id") @db.Uuid
  cloudinaryPublicId String   @unique @map("cloudinary_public_id")
  secureUrl          String   @map("secure_url")
  format             String?  @db.VarChar(10)
  bytes              Int?
  width              Int?
  height             Int?
  isPrimary          Boolean  @default(false) @map("is_primary")
  position           Int      @default(0)
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz
  product            Product  @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@index([productId])
  @@map("attachments")
}

model Order {
  id              String               @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orderNumber     String               @unique @map("order_number") @db.VarChar(20)
  customerId      String               @map("customer_id") @db.Uuid
  status          OrderStatus          @default(PENDING)
  totalAmount     Decimal              @default(0) @map("total_amount") @db.Decimal(12, 2)
  deliveryAddress String               @map("delivery_address")
  placedAt        DateTime             @default(now()) @map("placed_at") @db.Timestamptz
  updatedAt       DateTime             @updatedAt @map("updated_at") @db.Timestamptz
  customer        User                 @relation(fields: [customerId], references: [id], onDelete: Restrict)
  items           OrderItem[]
  statusHistory   OrderStatusHistory[]
  notifications   Notification[]

  @@index([customerId, placedAt])
  @@index([status])
  @@map("orders")
}

model OrderItem {
  id             String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orderId        String  @map("order_id") @db.Uuid
  productId      String  @map("product_id") @db.Uuid
  quantityKg     Decimal @map("quantity_kg") @db.Decimal(10, 3)
  unitPricePerKg Decimal @map("unit_price_per_kg") @db.Decimal(10, 2)
  lineTotal      Decimal @map("line_total") @db.Decimal(12, 2)
  order          Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product        Product @relation(fields: [productId], references: [id], onDelete: Restrict)

  @@unique([orderId, productId])
  @@map("order_items")
}

model OrderStatusHistory {
  id         String       @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orderId    String       @map("order_id") @db.Uuid
  fromStatus OrderStatus? @map("from_status")
  toStatus   OrderStatus  @map("to_status")
  changedBy  String?      @map("changed_by") @db.Uuid
  note       String?
  createdAt  DateTime     @default(now()) @map("created_at") @db.Timestamptz
  order      Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  actor      User?        @relation(fields: [changedBy], references: [id], onDelete: SetNull)

  @@index([orderId, createdAt])
  @@map("order_status_history")
}

model Notification {
  id        String           @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  userId    String           @map("user_id") @db.Uuid
  type      NotificationType
  title     String           @db.VarChar(160)
  body      String?
  orderId   String?          @map("order_id") @db.Uuid
  isRead    Boolean          @default(false) @map("is_read")
  readAt    DateTime?        @map("read_at") @db.Timestamptz
  createdAt DateTime         @default(now()) @map("created_at") @db.Timestamptz
  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  order     Order?           @relation(fields: [orderId], references: [id], onDelete: SetNull)

  @@index([userId, createdAt])
  @@map("notifications")
}

model PosSale {
  id            String        @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  saleNumber    String        @unique @map("sale_number") @db.VarChar(20)
  operatorId    String        @map("operator_id") @db.Uuid
  totalAmount   Decimal       @default(0) @map("total_amount") @db.Decimal(12, 2)
  paymentMethod PaymentMethod @default(CASH) @map("payment_method")
  createdAt     DateTime      @default(now()) @map("created_at") @db.Timestamptz
  operator      User          @relation(fields: [operatorId], references: [id], onDelete: Restrict)
  items         PosSaleItem[]

  @@index([operatorId, createdAt])
  @@map("pos_sales")
}

model PosSaleItem {
  id             String  @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  posSaleId      String  @map("pos_sale_id") @db.Uuid
  productId      String  @map("product_id") @db.Uuid
  quantityKg     Decimal @map("quantity_kg") @db.Decimal(10, 3)
  unitPricePerKg Decimal @map("unit_price_per_kg") @db.Decimal(10, 2)
  lineTotal      Decimal @map("line_total") @db.Decimal(12, 2)
  posSale        PosSale @relation(fields: [posSaleId], references: [id], onDelete: Cascade)
  product        Product @relation(fields: [productId], references: [id], onDelete: Restrict)

  @@map("pos_sale_items")
}

model AuditLog {
  id            BigInt      @id @default(autoincrement())
  actorId       String?     @map("actor_id") @db.Uuid
  action        AuditAction
  entityType    String      @map("entity_type") @db.VarChar(40)
  entityId      String?     @map("entity_id") @db.Uuid
  correlationId String?     @map("correlation_id") @db.Uuid
  metadata      Json        @default("{}")
  createdAt     DateTime    @default(now()) @map("created_at") @db.Timestamptz
  actor         User?       @relation(fields: [actorId], references: [id], onDelete: SetNull)

  @@index([entityType, entityId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

> Note: Prisma cannot express every PostgreSQL CHECK constraint or partial/GIN index natively. These (e.g. `chk_stock_nonneg`, `chk_reserved_le_stock`, the `gin_trgm_ops` search index, the single-primary-image partial unique index) are applied through a customized SQL migration appended to the Prisma migration so the production schema matches the DDL above exactly.

### Order Status State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> APPROVED
    APPROVED --> PREPARING
    PREPARING --> OUT_FOR_DELIVERY
    OUT_FOR_DELIVERY --> DELIVERED
    PENDING --> CANCELLED
    APPROVED --> CANCELLED
    DELIVERED --> [*]
    CANCELLED --> [*]
```

Forward-only progression through the fulfilment sequence (Req 6.1); cancellation allowed only from PENDING or APPROVED (Req 6.3); DELIVERED and CANCELLED are terminal (Req 6.5).
