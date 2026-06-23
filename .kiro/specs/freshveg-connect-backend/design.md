# Design Document: FreshVeg Connect Backend

## Overview

FreshVeg Connect Backend is a standalone Node.js + Express + TypeScript service located in a `/server` folder inside the existing TanStack Start monorepo. It exposes a REST API and a Socket.IO realtime layer, persists data in PostgreSQL through Prisma, and offloads media to Cloudinary. The frontend performs a full cutover from mock data to live backend data via a typed API client and React Query hooks.

- **Backend host:** Railway (Express API + Socket.IO on a shared HTTP server) with managed PostgreSQL.
- **Frontend host:** Vercel (TanStack Start, Vite + React 19).
- **Media:** Cloudinary (only `secure_url` + `publicId` persisted).
- **Currency:** Indian Rupee (₹). Prices stored as integer paise-free rupee decimals (`Decimal`), quantities in kilograms (`Decimal`).
- **Package manager:** bun. **Runtime:** Node.js.

## Architecture

### High-Level Diagram

```mermaid
graph LR
  subgraph Client["Frontend - Vercel"]
    UI["TanStack Start (React 19 + Vite)"]
    RQ["React Query hooks (src/lib/api/*)"]
    AC["api-client.ts (fetch + token refresh)"]
    WS["Socket.IO client"]
    UI --> RQ --> AC
    UI --> WS
  end

  subgraph Server["Backend - Railway"]
    EX["Express API (REST)"]
    IO["Socket.IO Server"]
    MW["Middleware: helmet, cors, rateLimit, auth, RBAC, zod, audit"]
    SVC["Service layer (modules)"]
    PRISMA["Prisma Client"]
    EX --> MW --> SVC
    IO --> SVC
    SVC --> PRISMA
  end

  DB[("PostgreSQL")]
  CLOUD["Cloudinary"]

  AC -- "HTTPS /api/*" --> EX
  WS -- "WSS (JWT handshake)" --> IO
  PRISMA --> DB
  SVC -- "upload buffer" --> CLOUD
```

Express and Socket.IO share a single Node `http.Server` instance so both REST and WebSocket traffic run on one port and one CORS policy.

### Request Lifecycle

```mermaid
sequenceDiagram
  participant C as Client
  participant E as Express
  participant V as Zod Validation
  participant A as Auth/RBAC
  participant S as Service
  participant P as Prisma
  participant IO as Socket.IO
  C->>E: HTTP request (+ Bearer access token)
  E->>A: requireAuth / requireRole
  A->>V: validate body/params/query
  V->>S: controller invokes service
  S->>P: queries / $transaction
  P-->>S: result
  S->>IO: emit lifecycle / notification events
  S-->>E: DTO
  E-->>C: JSON response
```

## Monorepo Folder Structure

```
/ (repo root, TanStack Start frontend)
├─ src/                         # existing frontend
│  ├─ lib/
│  │  ├─ api-client.ts          # NEW fetch wrapper (token + 401 refresh retry)
│  │  ├─ api/                   # NEW React Query hooks per resource
│  │  │  ├─ auth.ts
│  │  │  ├─ profile.ts
│  │  │  ├─ vegetables.ts
│  │  │  ├─ orders.ts
│  │  │  ├─ inventory.ts
│  │  │  ├─ pos.ts
│  │  │  ├─ dashboard.ts
│  │  │  ├─ notifications.ts
│  │  │  └─ socket.ts           # Socket.IO client + room subscriptions
│  │  └─ mock-data.ts           # REMOVED at cutover
│  └─ types/                    # NEW expanded domain types (replaces mock types)
│     └─ index.ts
└─ server/                      # NEW backend (bun + Node)
   ├─ package.json
   ├─ tsconfig.json
   ├─ .env.example
   ├─ prisma/
   │  ├─ schema.prisma
   │  ├─ migrations/
   │  └─ seed.ts
   └─ src/
      ├─ index.ts               # bootstrap http server + express + socket.io
      ├─ app.ts                 # express app assembly (middleware + routes)
      ├─ config/
      │  ├─ env.ts              # zod-validated env loader
      │  ├─ prisma.ts           # PrismaClient singleton
      │  ├─ cloudinary.ts       # cloudinary SDK config
      │  └─ logger.ts
      ├─ middleware/
      │  ├─ require-auth.ts
      │  ├─ require-role.ts
      │  ├─ validate.ts         # zod validation middleware
      │  ├─ error-handler.ts
      │  ├─ rate-limit.ts
      │  ├─ audit.ts            # audit log on admin mutations
      │  └─ upload.ts           # multer memory storage + file filter
      ├─ modules/
      │  ├─ auth/               # controller, service, routes, schemas
      │  ├─ users/              # profile + role management
      │  ├─ vegetables/
      │  ├─ orders/
      │  ├─ inventory/
      │  ├─ pos/
      │  ├─ notifications/
      │  ├─ dashboard/
      │  └─ uploads/
      ├─ services/
      │  ├─ token-service.ts    # JWT sign/verify, refresh rotation
      │  ├─ cloudinary-service.ts
      │  ├─ invoice-service.ts  # PDF generation (pdfkit)
      │  └─ audit-service.ts
      ├─ sockets/
      │  ├─ io.ts               # Socket.IO server + handshake auth
      │  ├─ rooms.ts            # room naming helpers
      │  └─ events.ts           # event name constants + emit map
      └─ utils/
         ├─ errors.ts           # AppError + http status helpers
         ├─ order-status.ts     # lifecycle transition rules + event map
         └─ derive-status.ts    # vegetable stock status derivation
```

Each module follows **controller → service → Prisma** layering:
- **controller**: parses validated input, calls service, shapes HTTP response.
- **service**: business logic, transactions, emits socket events. No Express types.
- **routes**: wires path + method + middleware (auth, role, validate, upload) to controller.
- **schemas**: Zod request schemas.

## Data Model (Prisma + PostgreSQL)

### Entity-Relationship Diagram

```mermaid
erDiagram
  User ||--o{ Order : places
  User ||--o{ Attachment : owns
  User ||--o{ Notification : receives
  User ||--o{ POSSale : operates
  User ||--o{ AuditLog : performs
  Order ||--o{ OrderItem : contains
  Order ||--o{ Attachment : has
  Order ||--o{ OrderTracking : tracks
  Vegetable ||--o{ OrderItem : referenced_by
  Vegetable ||--o{ POSItem : referenced_by
  POSSale ||--o{ POSItem : contains

  User {
    string id PK
    string email UK
    string passwordHash
    string refreshTokenHash
    Role role
    string fullName
    string address
    string phone
    string altPhone
    string resetTokenHash
    datetime resetTokenExpiresAt
    datetime createdAt
    datetime updatedAt
  }
  Vegetable {
    string id PK
    string name
    string emoji
    decimal pricePerKg
    decimal stockKg
    Category category
    Freshness freshness
    decimal lowStockThreshold
    string imageUrl
    string imagePublicId
    datetime createdAt
    datetime updatedAt
  }
  Order {
    string id PK
    string customerId FK
    OrderType type
    OrderStatus status
    decimal total
    string textContent
    datetime createdAt
    datetime updatedAt
  }
  OrderItem {
    string id PK
    string orderId FK
    string vegetableId FK
    decimal quantityKg
    decimal unitPrice
  }
  Attachment {
    string id PK
    string orderId FK
    string userId FK
    AttachmentType type
    string cloudinaryUrl
    string publicId
    string mimeType
    int sizeBytes
    datetime createdAt
  }
  OrderTracking {
    string id PK
    string orderId FK
    OrderStatus status
    string note
    datetime createdAt
  }
  Notification {
    string id PK
    string userId FK
    string type
    string title
    string body
    boolean read
    datetime createdAt
  }
  POSSale {
    string id PK
    string operatorId FK
    decimal total
    string invoiceNo UK
    datetime createdAt
  }
  POSItem {
    string id PK
    string posSaleId FK
    string vegetableId FK
    decimal quantityKg
    decimal unitPrice
  }
  AuditLog {
    string id PK
    string actorId FK
    string action
    string entity
    string entityId
    json metadata
    datetime createdAt
  }
```

### Prisma Schema

```prisma
// server/prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  CUSTOMER
  ADMIN
}

enum Category {
  LEAFY
  ROOT
  FRUITS
  HERBS
}

enum Freshness {
  PREMIUM
  FRESH
  DAILY
}

enum OrderType {
  CART
  TEXT
  VOICE
  PHOTO
}

enum OrderStatus {
  SUBMITTED
  VIEWED
  VOICE_REVIEWED
  PHOTO_REVIEWED
  APPROVED
  PREPARING
  OUT_FOR_DELIVERY
  DELIVERED
}

enum AttachmentType {
  VOICE
  PHOTO
  IMAGE
}

model User {
  id                 String         @id @default(cuid())
  email              String         @unique
  passwordHash       String
  refreshTokenHash   String?
  role               Role           @default(CUSTOMER)
  fullName           String
  address            String?
  phone              String
  altPhone           String?
  resetTokenHash     String?
  resetTokenExpiresAt DateTime?
  orders             Order[]
  attachments        Attachment[]
  notifications      Notification[]
  posSales           POSSale[]
  auditLogs          AuditLog[]
  createdAt          DateTime       @default(now())
  updatedAt          DateTime       @updatedAt

  @@index([email])
}

model Vegetable {
  id                String      @id @default(cuid())
  name              String
  emoji             String      @default("🥬")
  pricePerKg        Decimal     @db.Decimal(10, 2)
  stockKg           Decimal     @db.Decimal(10, 2) @default(0)
  category          Category
  freshness         Freshness   @default(FRESH)
  lowStockThreshold Decimal     @db.Decimal(10, 2) @default(50)
  imageUrl          String?
  imagePublicId     String?
  orderItems        OrderItem[]
  posItems          POSItem[]
  createdAt         DateTime    @default(now())
  updatedAt         DateTime    @updatedAt

  @@index([name])
}

model Order {
  id          String          @id @default(cuid())
  customerId  String
  customer    User            @relation(fields: [customerId], references: [id], onDelete: Cascade)
  type        OrderType
  status      OrderStatus     @default(SUBMITTED)
  total       Decimal         @db.Decimal(10, 2) @default(0)
  textContent String?
  items       OrderItem[]
  attachments Attachment[]
  tracking    OrderTracking[]
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt

  @@index([status, customerId])
  @@index([customerId])
}

model OrderItem {
  id          String    @id @default(cuid())
  orderId     String
  order       Order     @relation(fields: [orderId], references: [id], onDelete: Cascade)
  vegetableId String
  vegetable   Vegetable @relation(fields: [vegetableId], references: [id], onDelete: Restrict)
  quantityKg  Decimal   @db.Decimal(10, 2)
  unitPrice   Decimal   @db.Decimal(10, 2)

  @@index([orderId])
}

model Attachment {
  id            String         @id @default(cuid())
  orderId       String?
  order         Order?         @relation(fields: [orderId], references: [id], onDelete: Cascade)
  userId        String?
  user          User?          @relation(fields: [userId], references: [id], onDelete: Cascade)
  type          AttachmentType
  cloudinaryUrl String
  publicId      String
  mimeType      String
  sizeBytes     Int
  createdAt     DateTime       @default(now())

  @@index([orderId])
}

model OrderTracking {
  id        String      @id @default(cuid())
  orderId   String
  order     Order       @relation(fields: [orderId], references: [id], onDelete: Cascade)
  status    OrderStatus
  note      String?
  createdAt DateTime    @default(now())

  @@index([orderId, createdAt])
}

model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      String
  title     String
  body      String
  read      Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([userId, read])
}

model POSSale {
  id         String    @id @default(cuid())
  operatorId String
  operator   User      @relation(fields: [operatorId], references: [id], onDelete: Restrict)
  total      Decimal   @db.Decimal(10, 2)
  invoiceNo  String    @unique
  items      POSItem[]
  createdAt  DateTime  @default(now())

  @@index([operatorId])
}

model POSItem {
  id          String    @id @default(cuid())
  posSaleId   String
  posSale     POSSale   @relation(fields: [posSaleId], references: [id], onDelete: Cascade)
  vegetableId String
  vegetable   Vegetable @relation(fields: [vegetableId], references: [id], onDelete: Restrict)
  quantityKg  Decimal   @db.Decimal(10, 2)
  unitPrice   Decimal   @db.Decimal(10, 2)

  @@index([posSaleId])
}

model AuditLog {
  id        String   @id @default(cuid())
  actorId   String
  actor     User     @relation(fields: [actorId], references: [id], onDelete: Cascade)
  action    String   // CREATE | UPDATE | DELETE
  entity    String   // e.g. "Vegetable", "Order"
  entityId  String
  metadata  Json?
  createdAt DateTime @default(now())

  @@index([actorId])
  @@index([entity, entityId])
}
```

### Constraints and Indexes

- **Unique constraints:** `User.email`, `POSSale.invoiceNo`.
- **Indexes:** vegetable name (search), `Order(status, customerId)` composite, `Order(customerId)`, `Notification(userId, read)`, `OrderTracking(orderId, createdAt)`.
- **Foreign keys / onDelete:** `Order.customer` Cascade; `OrderItem`/`Attachment`/`OrderTracking` Cascade from `Order`; `OrderItem.vegetable` and `POSItem.vegetable` Restrict (preserve referential history); `Notification.user` Cascade; `POSItem` Cascade from `POSSale`; `AuditLog.actor` Cascade.
- **Non-negative CHECK constraints:** Prisma does not natively express CHECK, so a migration adds raw SQL:
  ```sql
  ALTER TABLE "Vegetable"  ADD CONSTRAINT veg_stock_nonneg       CHECK ("stockKg" >= 0);
  ALTER TABLE "Vegetable"  ADD CONSTRAINT veg_price_nonneg       CHECK ("pricePerKg" >= 0);
  ALTER TABLE "Vegetable"  ADD CONSTRAINT veg_threshold_nonneg   CHECK ("lowStockThreshold" >= 0);
  ALTER TABLE "OrderItem"  ADD CONSTRAINT orderitem_qty_pos      CHECK ("quantityKg" > 0);
  ALTER TABLE "POSItem"    ADD CONSTRAINT positem_qty_pos        CHECK ("quantityKg" > 0);
  ALTER TABLE "Order"      ADD CONSTRAINT order_total_nonneg     CHECK ("total" >= 0);
  ALTER TABLE "POSSale"    ADD CONSTRAINT possale_total_nonneg   CHECK ("total" >= 0);
  ```

### Derived Values

- **Vegetable status** is not stored; it is derived in DTOs:
  ```
  if stockKg <= 0            -> "Out"
  else if stockKg <= lowStockThreshold -> "Low Stock"
  else                       -> "Active"
  ```

## Service Layer

### Order Status Lifecycle

Allowed transitions (validated in `utils/order-status.ts`):

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED
  SUBMITTED --> VIEWED
  VIEWED --> VOICE_REVIEWED
  VIEWED --> PHOTO_REVIEWED
  VIEWED --> APPROVED
  VOICE_REVIEWED --> APPROVED
  PHOTO_REVIEWED --> APPROVED
  APPROVED --> PREPARING
  PREPARING --> OUT_FOR_DELIVERY
  OUT_FOR_DELIVERY --> DELIVERED
  DELIVERED --> [*]
```

```typescript
// server/src/utils/order-status.ts
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  SUBMITTED:        ["VIEWED"],
  VIEWED:           ["VOICE_REVIEWED", "PHOTO_REVIEWED", "APPROVED"],
  VOICE_REVIEWED:   ["APPROVED"],
  PHOTO_REVIEWED:   ["APPROVED"],
  APPROVED:         ["PREPARING"],
  PREPARING:        ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED:        [],
};

export const STATUS_EVENT_MAP: Record<OrderStatus, string | null> = {
  SUBMITTED:        null,            // newOrder handled separately on creation
  VIEWED:           "orderViewed",
  VOICE_REVIEWED:   "voiceReviewed",
  PHOTO_REVIEWED:   "photoReviewed",
  APPROVED:         "orderApproved",
  PREPARING:        "orderPreparing",
  OUT_FOR_DELIVERY: "outForDelivery",
  DELIVERED:        "orderDelivered",
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
```

### Inventory Reservation (Atomic)

Order creation that reserves stock and POS sales both run inside a Prisma `$transaction` to guarantee atomic stock checks and decrements.

```typescript
// orders.service.ts (cart order, simplified)
async function createCartOrder(customerId: string, lines: CartLine[]) {
  return prisma.$transaction(async (tx) => {
    let total = new Decimal(0);
    const itemData = [];
    for (const line of lines) {
      const veg = await tx.vegetable.findUniqueOrThrow({ where: { id: line.vegetableId } });
      if (veg.stockKg.lessThan(line.quantityKg)) {
        throw new AppError(400, `Insufficient stock for ${veg.name}`);
      }
      await tx.vegetable.update({
        where: { id: veg.id },
        data: { stockKg: { decrement: line.quantityKg } },
      });
      const unitPrice = veg.pricePerKg;
      total = total.plus(unitPrice.times(line.quantityKg));
      itemData.push({ vegetableId: veg.id, quantityKg: line.quantityKg, unitPrice });
    }
    const order = await tx.order.create({
      data: {
        customerId, type: "CART", status: "SUBMITTED", total,
        items: { create: itemData },
        tracking: { create: { status: "SUBMITTED" } },
      },
      include: { items: true, tracking: true },
    });
    return order;
  });
}
```

### POS Stock Reduction (Atomic)

```typescript
// pos.service.ts (simplified)
async function createPosSale(operatorId: string, lines: PosLine[]) {
  return prisma.$transaction(async (tx) => {
    let total = new Decimal(0);
    const itemData = [];
    for (const line of lines) {
      const veg = await tx.vegetable.findUniqueOrThrow({ where: { id: line.vegetableId } });
      if (veg.stockKg.lessThan(line.quantityKg)) {
        throw new AppError(400, `Insufficient stock for ${veg.name}`); // rolls back all
      }
      await tx.vegetable.update({
        where: { id: veg.id },
        data: { stockKg: { decrement: line.quantityKg } },
      });
      total = total.plus(veg.pricePerKg.times(line.quantityKg));
      itemData.push({ vegetableId: veg.id, quantityKg: line.quantityKg, unitPrice: veg.pricePerKg });
    }
    return tx.pOSSale.create({
      data: { operatorId, total, invoiceNo: generateInvoiceNo(), items: { create: itemData } },
      include: { items: true },
    });
  });
}
```

### Status Transition Service

```typescript
// orders.service.ts
async function updateStatus(orderId: string, to: OrderStatus, note?: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (!canTransition(order.status, to)) {
    throw new AppError(409, `Invalid transition ${order.status} -> ${to}`);
  }
  const updated = await prisma.$transaction(async (tx) => {
    const o = await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.orderTracking.create({ data: { orderId, status: to, note } });
    return o;
  });
  const event = STATUS_EVENT_MAP[to];
  if (event) emitToCustomer(updated.customerId, event, { orderId, status: to });
  return updated;
}
```

## API Design

Base path: `/api`. All responses JSON. Auth column: `public`, `auth` (any authenticated), `customer`, `admin`. Errors use a consistent shape:

```json
{ "error": { "code": "BAD_REQUEST", "message": "...", "details": [] } }
```

### Auth (`/api/auth`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/register` | public | `{ email, password, fullName, phone, altPhone? }` | `201 { user, accessToken, refreshToken }` |
| POST | `/login` | public | `{ email, password }` | `200 { user, accessToken, refreshToken }` / `401` |
| POST | `/refresh` | public | `{ refreshToken }` | `200 { accessToken, refreshToken }` (rotated) |
| POST | `/logout` | auth | `{}` | `204` (clears refreshTokenHash) |
| POST | `/forgot-password` | public | `{ email }` | `200 { ok: true }` (no enumeration) |
| POST | `/reset-password` | public | `{ token, newPassword }` | `200 { ok: true }` |

Rate limiting applied to `/login`, `/register`, `/forgot-password`, `/reset-password`.

### Profile / Users (`/api/users`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/me` | auth | – | `200 { profile }` |
| PATCH | `/me` | auth | `{ fullName?, address?, phone, altPhone? }` | `200 { profile }` / `400` |
| GET | `/` | admin | query `?role=&search=` | `200 { users[] }` |
| PATCH | `/:id/role` | admin | `{ role: "ADMIN" \| "CUSTOMER" }` | `200 { user }` (audited) |

### Vegetables (`/api/vegetables`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/` | public | `?search=&category=&status=&page=&pageSize=` | `200 { items[], page, total }` |
| GET | `/:id` | public | – | `200 { vegetable }` |
| POST | `/` | admin | multipart `{ fields..., image? }` | `201 { vegetable }` (audited) |
| PATCH | `/:id` | admin | multipart `{ fields..., image? }` | `200 { vegetable }` (audited) |
| DELETE | `/:id` | admin | – | `204` (audited) |

Catalog items include derived `status`. Search matches `name` case-insensitively (`contains`). Filters: `category`, derived `status`.

### Cart (`/api/cart`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/` | customer | – | `200 { items[] }` |
| POST | `/items` | customer | `{ vegetableId, quantityKg }` | `200 { cart }` |
| PATCH | `/items/:vegetableId` | customer | `{ quantityKg }` | `200 { cart }` |
| DELETE | `/items/:vegetableId` | customer | – | `200 { cart }` |

Cart is persisted per customer (lightweight `CartItem` rows can be added, or held server-side keyed by user; the design uses a derived in-memory/Redis-friendly store — see Scalability). For the cutover, cart is materialized into an Order on checkout.

### Orders (`/api/orders`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/cart` | customer | `{ items: [{ vegetableId, quantityKg }] }` | `201 { order }` → emits `newOrder` |
| POST | `/text` | customer | `{ textContent }` | `201 { order }` → emits `newOrder` |
| POST | `/voice` | customer | multipart `voice` (audio) | `201 { order }` → emits `newOrder` |
| POST | `/photo` | customer | multipart `photo` (image) | `201 { order }` → emits `newOrder` |
| GET | `/` | auth | customer: own; admin: all `?status=&customerId=` | `200 { orders[] }` |
| GET | `/:id` | auth | – | `200 { order, items, attachments, tracking }` |
| PATCH | `/:id/status` | admin | `{ status, note? }` | `200 { order }` → emits mapped event (audited) |
| GET | `/:id/tracking` | auth | – | `200 { tracking[] }` (chronological) |
| GET | `/:id/attachment` | admin | – | `200 { url }` (Cloudinary secure_url) |

Voice/photo uploads use multer memory storage; the buffer is streamed to Cloudinary, and only the returned URL/publicId is stored as an `Attachment`. Voice orders set `type=VOICE`, photo orders `type=PHOTO`.

### Inventory (`/api/inventory`)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/` | admin | `200 { items[] with derived status }` |
| GET | `/alerts` | admin | `200 { lowStock[], outOfStock[] }` |

### POS (`/api/pos`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/sales` | admin | `{ items: [{ vegetableId, quantityKg }] }` | `201 { sale, invoiceNo }` / `400` (over-stock) |
| GET | `/sales` | admin | `?from=&to=` | `200 { sales[] }` |
| GET | `/sales/:id` | admin | – | `200 { sale, items }` |
| GET | `/sales/:id/invoice.pdf` | admin | – | `200 application/pdf` |

### Dashboard (`/api/dashboard`)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/metrics` | admin | `200 { totalOrders, pendingOrders, approvedOrders, deliveredOrders, customerCount, vegetableCount, totalRevenue }` |

`totalRevenue` sums `Order.total` for `DELIVERED` orders (in INR). Pending = orders not yet `APPROVED`/terminal per business rule.

### Notifications (`/api/notifications`)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/` | auth | `200 { notifications[] }` |
| PATCH | `/:id/read` | auth | `200 { notification }` |
| PATCH | `/read-all` | auth | `200 { ok: true }` |

### Uploads (`/api/uploads`)

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| POST | `/image` | admin | multipart `file` | `201 { url, publicId }` |

## Cloudinary Integration

```typescript
// server/src/services/cloudinary-service.ts
const ALLOWED_MIME: Record<AttachmentType, string[]> = {
  IMAGE: ["image/jpeg", "image/png", "image/webp"],
  PHOTO: ["image/jpeg", "image/png", "image/webp"],
  VOICE: ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a"],
};
const MAX_BYTES = { IMAGE: 5_000_000, PHOTO: 5_000_000, VOICE: 10_000_000 };
const FOLDER = { IMAGE: "freshveg/images", PHOTO: "freshveg/photos", VOICE: "freshveg/voice" };

export async function uploadBuffer(buffer: Buffer, type: AttachmentType, mimeType: string) {
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: FOLDER[type], resource_type: type === "VOICE" ? "video" : "image" },
      (err, res) => (err || !res ? reject(err) : resolve({ url: res.secure_url, publicId: res.public_id }))
    );
    Readable.from(buffer).pipe(stream);
  });
}
```

- **Validation middleware** (`middleware/upload.ts`) uses multer `memoryStorage` with a `fileFilter` checking mime type against the allowed list and `limits.fileSize` enforcing the size cap; violations short-circuit with HTTP 400 **before** any Cloudinary call.
- Only `secure_url` (`cloudinaryUrl`) and `public_id` (`publicId`) are persisted, plus `mimeType` and `sizeBytes`. No binary content touches the database.
- Cloudinary `resource_type` is `video` for audio (Cloudinary handles audio under the video pipeline) and `image` for photos/images.

## Socket.IO Realtime Layer

```typescript
// server/src/sockets/io.ts
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  try {
    const payload = verifyAccessToken(token); // { sub, role }
    socket.data.userId = payload.sub;
    socket.data.role = payload.role;
    next();
  } catch {
    next(new Error("UNAUTHORIZED"));
  }
});

io.on("connection", (socket) => {
  if (socket.data.role === "ADMIN") socket.join("admin_room");
  socket.join(`customer_${socket.data.userId}`);
});
```

- **Rooms:** `admin_room` (all admins), `customer_{customerId}` (per user).
- **Emit map (lifecycle → event):**

| Trigger | Event | Target room |
|---|---|---|
| Order created | `newOrder` | `admin_room` |
| → VIEWED | `orderViewed` | `customer_{id}` |
| → VOICE_REVIEWED | `voiceReviewed` | `customer_{id}` |
| → PHOTO_REVIEWED | `photoReviewed` | `customer_{id}` |
| → APPROVED | `orderApproved` | `customer_{id}` |
| → PREPARING | `orderPreparing` | `customer_{id}` |
| → OUT_FOR_DELIVERY | `outForDelivery` | `customer_{id}` |
| → DELIVERED | `orderDelivered` | `customer_{id}` |
| Notification created | `newNotification` | `customer_{userId}` |

- **CORS:** Socket.IO server configured with `cors.origin = FRONTEND_ORIGIN`, sharing the same allowlist as Express.
- **Shared HTTP server:** `const server = http.createServer(app); const io = new Server(server, { cors });` — Express and Socket.IO bind to one port.

## Authentication & Authorization

- **Access token:** JWT signed with `JWT_ACCESS_SECRET`, short TTL (e.g., 15m), payload `{ sub, role }`.
- **Refresh token:** JWT signed with `JWT_REFRESH_SECRET`, long TTL (e.g., 7d). A bcrypt hash of the refresh token is stored in `User.refreshTokenHash`.
- **Rotation:** On `/refresh`, the presented refresh token is verified and compared (bcrypt) to the stored hash; a new access + refresh pair is issued and the new refresh hash replaces the old one (single-use rotation).
- **Logout:** Sets `refreshTokenHash = null`, invalidating refresh.
- **Password reset:** `/forgot-password` generates a random token, stores `resetTokenHash` + `resetTokenExpiresAt`; `/reset-password` verifies the token before setting a new bcrypt password hash and clearing the reset fields.
- **Hashing:** bcrypt (cost ≥ 10) for passwords and refresh tokens.

```typescript
// middleware/require-auth.ts
export function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  const payload = verifyAccessToken(token); // throws -> 401 via error handler
  req.user = { id: payload.sub, role: payload.role };
  next();
}
// middleware/require-role.ts
export const requireRole = (...roles: Role[]) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new AppError(403, "Forbidden"));
```

## Security

- **Helmet:** applied app-wide for security headers.
- **Rate limiting:** `express-rate-limit` on `/api/auth/*` (e.g., 10 req/min/IP) returning 429 when exceeded.
- **CORS:** `cors({ origin: env.FRONTEND_ORIGIN, credentials: true })` — only the configured frontend origin is allowed; others rejected.
- **Zod validation:** `validate(schema)` middleware parses `body`/`params`/`query`; on failure returns 400 with structured `details`.
- **SQL injection:** all DB access goes through Prisma's parameterized client; no raw string interpolation in queries.
- **Audit logging:** `audit()` middleware / `auditService.record()` writes an `AuditLog` entry `{ actorId, action, entity, entityId, metadata }` for every admin create/update/delete (vegetables, role changes, order status, POS sales).

```typescript
// middleware/audit.ts
export const audit = (action: string, entity: string) => async (req, res, next) => {
  res.on("finish", async () => {
    if (res.statusCode < 400 && req.user?.role === "ADMIN") {
      await auditService.record({
        actorId: req.user.id, action, entity,
        entityId: res.locals.entityId ?? req.params.id ?? "",
        metadata: { body: req.body },
      });
    }
  });
  next();
};
```

## Frontend Integration & Cutover

### API Client

```typescript
// src/lib/api-client.ts
const BASE = import.meta.env.VITE_API_BASE_URL;
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401 && retry) {
    const refreshed = await tryRefresh();      // POST /api/auth/refresh using stored refresh token
    if (refreshed) return request<T>(path, init, false); // retry once
  }
  if (!res.ok) throw await toApiError(res);
  return res.status === 204 ? (undefined as T) : res.json();
}
export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown) => request<T>(p, { method: "POST", body: serialize(body) }),
  patch: <T>(p: string, body?: unknown) => request<T>(p, { method: "PATCH", body: serialize(body) }),
  del: <T>(p: string) => request<T>(p, { method: "DELETE" }),
};
```

The wrapper attaches the access token, and on a 401 transparently calls `/api/auth/refresh` once and retries the original request. FormData bodies (voice/photo uploads) skip the JSON content-type header.

### React Query Hooks (per resource)

`src/lib/api/*.ts` exposes typed hooks, e.g.:

```typescript
// src/lib/api/vegetables.ts
export const useVegetables = (params: CatalogQuery) =>
  useQuery({ queryKey: ["vegetables", params], queryFn: () => api.get<VegetablePage>(`/api/vegetables?${qs(params)}`) });
export const useCreateVegetable = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fd: FormData) => api.post<Vegetable>("/api/vegetables", fd),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vegetables"] }),
  });
};
```

Resource modules: `auth.ts`, `profile.ts`, `vegetables.ts`, `orders.ts`, `inventory.ts`, `pos.ts`, `dashboard.ts`, `notifications.ts`, plus `socket.ts` for realtime invalidation (socket events trigger `queryClient.invalidateQueries`).

### Expanded Types (replaces mock-data types)

`src/types/index.ts` mirrors the backend domain — `Role`, `Category`, `Freshness`, `OrderType`, `OrderStatus`, `AttachmentType`, and entity DTOs `User/Profile`, `Vegetable` (with derived `status`), `Order`, `OrderItem`, `Attachment`, `OrderTracking`, `Notification`, `POSSale`, `POSItem`. These replace the local `Vegetable`/`Order` shapes from `mock-data.ts`.

### Route → Hook Mapping

| Route | Hooks used |
|---|---|
| `home.tsx` | `useVegetables` (featured), `useDashboardMetrics` (if admin) |
| `catalog.tsx` | `useVegetables` (search/filter/pagination), `useAddToCart` |
| `order.tsx` | `useCreateCartOrder`, `useCreateTextOrder`, `useCreateVoiceOrder`, `useCreatePhotoOrder` |
| `tracking.tsx` | `useOrder`, `useOrderTracking`, socket `order*` events |
| `notifications.tsx` | `useNotifications`, `useMarkRead`, socket `newNotification` |
| `profile.tsx` | `useProfile`, `useUpdateProfile` |
| `auth.tsx` | `useLogin`, `useRegister`, `useForgotPassword` |
| `admin.tsx` (dashboard) | `useDashboardMetrics`, socket `newOrder` |
| `admin.inventory.tsx` | `useInventory`, `useInventoryAlerts`, `useCreate/Update/DeleteVegetable` |
| `admin.orders.tsx` | `useOrders`, `useUpdateOrderStatus`, `useOrderAttachment` |
| `admin.customers.tsx` | `useUsers`, `useUpdateUserRole` |

**Cutover:** `src/lib/mock-data.ts` is deleted; no module imports it. A build/lint check (no references to `mock-data`) gates the cutover.

## Error Handling

- Central `error-handler.ts` maps `AppError(status, message, details?)` to the JSON error shape; unknown errors → 500 with generic message (no stack leakage in production).
- Prisma known errors mapped: `P2002` (unique violation) → 409, `P2025` (not found) → 404.
- JWT verification failures → 401; RBAC failures → 403; Zod failures → 400; invalid status transition → 409; insufficient stock / bad upload → 400.
- Transactions roll back fully on any thrown error (stock never partially decremented).

## Deployment

### Environment Variables (server)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (Railway managed) |
| `JWT_ACCESS_SECRET` | Access token signing secret |
| `JWT_REFRESH_SECRET` | Refresh token signing secret |
| `JWT_ACCESS_TTL` / `JWT_REFRESH_TTL` | Token lifetimes |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary credentials |
| `FRONTEND_ORIGIN` | Allowed CORS origin |
| `PORT` | HTTP port (Railway injects) |

`config/env.ts` validates all env vars with Zod at startup and exits if any required value is missing.

### Frontend Env

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL used by `api-client.ts` and socket client |

### Platform

- **Backend → Railway:** Node runtime, bun install/build; managed PostgreSQL addon provides `DATABASE_URL`. Start command runs migrations then boots the server.
- **Frontend → Vercel:** Vite build with `VITE_API_BASE_URL` set to the Railway URL.

### Scripts (`server/package.json`)

```json
{
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate deploy",
    "prisma:migrate:dev": "prisma migrate dev",
    "prisma:seed": "tsx prisma/seed.ts",
    "postinstall": "prisma generate"
  }
}
```

Seed (`prisma/seed.ts`) inserts initial vegetables (mirroring the former mock catalog: Tomato, Onion, Spinach, Carrot, Broccoli, Potato, Lettuce, Bell Pepper) and at least one Admin user with a bcrypt-hashed password.

## Scalability

- **Stateless API:** No in-process session state (JWT-based auth), enabling horizontal scaling behind a load balancer. Cart state, if held server-side, should move to Redis rather than process memory.
- **Socket.IO scaling:** Add `@socket.io/redis-adapter` when running multiple instances so room broadcasts (`admin_room`, `customer_{id}`) fan out across nodes.
- **Database:** Indexes on hot query paths (vegetable name search, order status+customer, notifications userId+read, tracking by order/time). List endpoints are paginated (`page`/`pageSize`) to bound payloads.
- **Media offloading:** Cloudinary serves and transforms media via CDN; the backend never proxies binary content, keeping the API and DB lightweight.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Password hashing round-trip

*For any* registration input, the stored `passwordHash` is never equal to the plaintext password, and `bcrypt.compare(plaintext, passwordHash)` returns true.

**Validates: Requirements 1.1, 11.1**

### Property 2: Login issues verifiable token pair

*For any* registered user logging in with correct credentials, the response contains an access token and a refresh token that both verify against their respective secrets, and the access token payload encodes the user's id and role.

**Validates: Requirements 1.2**

### Property 3: Refresh rotation and logout invalidation

*For any* logged-in user, presenting a valid refresh token yields a new valid access token (and rotated refresh token), and after logout (or after a rotation) the previously stored refresh token can no longer mint access tokens.

**Validates: Requirements 1.4, 1.5**

### Property 4: RBAC enforcement

*For any* protected endpoint and *any* role lacking permission for it, the request is denied with 403, while a request bearing a permitted role succeeds authorization.

**Validates: Requirements 1.7**

### Property 5: Profile persistence round-trip

*For any* valid profile update (required phone present), reading the profile back returns exactly the saved field values for the authenticated customer.

**Validates: Requirements 2.1, 2.3**

### Property 6: Catalog DTO completeness

*For any* vegetable returned by the catalog endpoint, the DTO includes a name, image URL field, price in INR, and stock quantity.

**Validates: Requirements 3.1**

### Property 7: Search correctness

*For any* dataset of vegetables and *any* search term, the returned set equals exactly the vegetables whose name matches the term (case-insensitive substring) — no matching item is omitted and no non-matching item is included.

**Validates: Requirements 3.2**

### Property 8: Filter correctness

*For any* filter criteria, every vegetable in the result satisfies the filter predicate, and every stored vegetable satisfying the predicate appears in the result.

**Validates: Requirements 3.3**

### Property 9: Cart round-trip

*For any* sequence of add-to-cart operations, reading the cart returns each added vegetable with its recorded quantity.

**Validates: Requirements 3.4**

### Property 10: Order total invariant

*For any* cart order created from a set of line items, the persisted OrderItems mirror the requested lines and the order total equals the sum of `quantityKg × unitPrice` across all items.

**Validates: Requirements 4.1**

### Property 11: Text order round-trip

*For any* text string submitted as a text order, the created order has type TEXT and its persisted `textContent` equals the submitted text.

**Validates: Requirements 4.2**

### Property 12: Attachment stores only URL reference

*For any* successfully uploaded voice or photo order file, the linked Attachment stores the Cloudinary secure URL and publicId (plus mime type and size) and no binary file content, with attachment type VOICE for voice orders and PHOTO for photo orders.

**Validates: Requirements 4.3, 4.4, 8.1**

### Property 13: Upload validation rejection

*For any* uploaded file whose mime type is not in the allowed set or whose size exceeds the configured limit, the request is rejected with HTTP 400 before any Cloudinary upload occurs.

**Validates: Requirements 4.5, 8.2**

### Property 14: Order creation initial state

*For any* newly created order, its status is SUBMITTED and exactly one initial OrderTracking entry with status SUBMITTED exists.

**Validates: Requirements 5.1**

### Property 15: Lifecycle transition validity

*For any* current order status and *any* target status, the status update succeeds only if the target is in the allowed-transition set for the current status; otherwise it is rejected and the stored status is unchanged.

**Validates: Requirements 5.2, 7.4**

### Property 16: Tracking history reflects transitions

*For any* sequence of valid status transitions applied to an order, requesting the tracking history returns one entry per applied transition (plus the initial SUBMITTED entry), each carrying the new status and a timestamp, in chronological order.

**Validates: Requirements 5.3, 5.4**

### Property 17: Socket room assignment by role

*For any* authenticated socket connection, an Admin joins `admin_room` and every authenticated user joins `customer_{userId}`.

**Validates: Requirements 6.1**

### Property 18: Lifecycle-to-event mapping

*For any* valid status transition, the event emitted to the order's `customer_{customerId}` room is exactly the event mapped to the target status (`orderViewed`, `voiceReviewed`, `photoReviewed`, `orderApproved`, `orderPreparing`, `outForDelivery`, or `orderDelivered`).

**Validates: Requirements 6.3**

### Property 19: Dashboard metrics aggregation

*For any* dataset of orders, users, and vegetables, the dashboard metrics equal the independently computed aggregates: total/pending/approved/delivered order counts, customer count, vegetable count, and total revenue (sum of delivered order totals in INR).

**Validates: Requirements 7.1**

### Property 20: Vegetable CRUD persistence

*For any* create, update, or delete operation on a vegetable, the subsequently read state reflects the applied change (created/updated fields present, or absent after delete).

**Validates: Requirements 7.2**

### Property 21: Role update round-trip

*For any* user, assigning or removing the Admin role results in that user's stored role equaling the applied role on read-back.

**Validates: Requirements 7.3**

### Property 22: Derived stock status function

*For any* vegetable with stock `s` and threshold `t`, the derived status is "Out" when `s <= 0`, "Low Stock" when `0 < s <= t`, and "Active" when `s > t`.

**Validates: Requirements 7.6**

### Property 23: POS sale items and total invariant

*For any* POS sale created from selected products and quantities within available stock, the recorded POSItems mirror the requested lines and the sale total equals the sum of `quantityKg × unitPrice` across all items.

**Validates: Requirements 9.1**

### Property 24: POS stock reduction invariant

*For any* completed POS sale, each sold vegetable's stock decreases by exactly the sold quantity.

**Validates: Requirements 9.3**

### Property 25: POS over-stock atomic rejection

*For any* POS sale requesting a quantity greater than available stock for any line, the sale is rejected with HTTP 400 and no vegetable's stock is changed.

**Validates: Requirements 9.4**

### Property 26: Audit log per admin mutation

*For any* admin create, update, or delete action that succeeds, exactly one AuditLog entry is appended capturing the actor id, action, entity, and entity id.

**Validates: Requirements 11.7**
