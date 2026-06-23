# Implementation Plan: FreshVeg Connect Backend

## Overview

This plan builds a standalone Node.js + Express + TypeScript backend in `/server` (bun package manager, Prisma + PostgreSQL, Cloudinary, Socket.IO) and performs a full frontend cutover from mock data to live backend data. Tasks are ordered for incremental construction: scaffold → data layer → auth → domain modules → realtime → security → frontend integration → tests → deployment. Each module follows the **controller → service → Prisma** layering from the design. Code is TypeScript throughout.

Property-based and unit test sub-tasks are marked optional (`*`) and reference the numbered Correctness Properties and requirement clauses they validate.

## Tasks

- [ ] 1. Backend scaffold and HTTP bootstrap
  - [x] 1.1 Initialize the `/server` project skeleton
    - Create `server/package.json` (bun) with scripts: `dev` (tsx watch), `build` (tsc), `start`, `prisma:generate`, `prisma:migrate`, `prisma:migrate:dev`, `prisma:seed`, `postinstall`
    - Add dependencies (express, @prisma/client, prisma, zod, jsonwebtoken, bcrypt, multer, cloudinary, socket.io, helmet, cors, express-rate-limit, pdfkit, decimal.js) and dev deps (typescript, tsx, @types/*)
    - Create `server/tsconfig.json` and the `src/` folder structure (`config/`, `middleware/`, `modules/`, `services/`, `sockets/`, `utils/`)
    - _Requirements: 13.1_
  - [x] 1.2 Implement Zod-validated environment loader `src/config/env.ts`
    - Validate `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`, `CLOUDINARY_*`, `FRONTEND_ORIGIN`, `PORT`; exit on missing required values
    - _Requirements: 13.2_
  - [x] 1.3 Implement shared utilities `src/utils/errors.ts` and `src/config/logger.ts`
    - `AppError(status, message, details?)` plus HTTP status helpers
    - _Requirements: 11.5_
  - [x] 1.4 Implement Prisma client singleton `src/config/prisma.ts`
    - Single shared `PrismaClient` instance reused across modules
    - _Requirements: 11.6_
  - [x] 1.5 Assemble Express app and HTTP server bootstrap
    - Create `src/middleware/error-handler.ts` mapping `AppError` and Prisma `P2002`→409 / `P2025`→404 to the standard error JSON shape
    - Create `src/app.ts` (express app with JSON parser, base middleware placeholders, health route, error handler) and `src/index.ts` (create `http.Server`, listen on `PORT`)
    - _Requirements: 13.2_

- [ ] 2. Data model, migration, and seed
  - [x] 2.1 Author `server/prisma/schema.prisma`
    - Define enums (Role, Category, Freshness, OrderType, OrderStatus, AttachmentType) and all 10 models (User, Vegetable, Order, OrderItem, Attachment, OrderTracking, Notification, POSSale, POSItem, AuditLog) with Decimal fields, indexes, unique constraints, and FK `onDelete` rules per design
    - _Requirements: 10.1_
  - [x] 2.2 Create the initial migration with raw-SQL CHECK constraints
    - Generate the migration that builds the schema, then add the non-negative/positive CHECK constraints (`veg_stock_nonneg`, `veg_price_nonneg`, `veg_threshold_nonneg`, `orderitem_qty_pos`, `positem_qty_pos`, `order_total_nonneg`, `possale_total_nonneg`) via raw SQL in the migration file
    - _Requirements: 10.2_
  - [x] 2.3 Implement seed script `server/prisma/seed.ts`
    - Insert the eight catalog vegetables mirroring the former mock data (Tomato, Onion, Spinach, Carrot, Broccoli, Potato, Lettuce, Bell Pepper) with category/price/stock, and at least one Admin user with a bcrypt-hashed password
    - _Requirements: 10.3_

- [ ] 3. Authentication module
  - [x] 3.1 Implement `src/services/token-service.ts`
    - JWT access/refresh sign + verify, payload `{ sub, role }`, refresh rotation, and bcrypt helpers (hash/compare) for passwords and refresh tokens (cost ≥ 10)
    - _Requirements: 1.2, 1.4, 11.1_
  - [x] 3.2 Implement `src/middleware/require-auth.ts` and `src/middleware/require-role.ts`
    - Parse Bearer token into `req.user`; role guard returns 403 when role not permitted
    - _Requirements: 1.7_
  - [x] 3.3 Implement Zod validation middleware `src/middleware/validate.ts`
    - Parse `body`/`params`/`query`; on failure return 400 with structured `details`
    - _Requirements: 11.5_
  - [x] 3.4 Define auth Zod schemas `src/modules/auth/auth.schemas.ts`
    - register, login, refresh, forgot-password, reset-password payloads
    - _Requirements: 1.1, 1.2, 1.6_
  - [x] 3.5 Implement `src/modules/auth/auth.service.ts`
    - register (bcrypt hash), login (verify + issue pair, 401 on bad creds), refresh (verify + rotate), logout (clear `refreshTokenHash`), forgot-password (store `resetTokenHash` + expiry, no enumeration), reset-password (verify token, set new hash)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
  - [x] 3.6 Implement `src/modules/auth/auth.controller.ts` and `auth.routes.ts`
    - Wire endpoints `/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` with validation middleware
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
  - [ ]* 3.7 Write property tests for auth token lifecycle
    - **Property 1: Password hashing round-trip** (Validates: Requirements 1.1, 11.1)
    - **Property 2: Login issues verifiable token pair** (Validates: Requirements 1.2)
    - **Property 3: Refresh rotation and logout invalidation** (Validates: Requirements 1.4, 1.5)
  - [ ]* 3.8 Write unit/integration tests for RBAC
    - **Property 4: RBAC enforcement** — permitted role passes, lacking role → 403 (Validates: Requirements 1.7)

- [ ] 4. Users / profile module
  - [x] 4.1 Define user Zod schemas `src/modules/users/users.schemas.ts`
    - profile update (required phone), admin role-assignment payload
    - _Requirements: 2.2, 7.3_
  - [x] 4.2 Implement `src/modules/users/users.service.ts`
    - `getMe`, `updateMe` (400 on missing required phone), admin `listUsers` (role/search filter), `setRole` with audit record
    - _Requirements: 2.1, 2.2, 2.3, 7.3_
  - [x] 4.3 Implement users controller and routes
    - `GET /me`, `PATCH /me`, `GET /` (admin), `PATCH /:id/role` (admin, audited)
    - _Requirements: 2.3, 7.3_
  - [ ]* 4.4 Write property tests for profile and roles
    - **Property 5: Profile persistence round-trip** (Validates: Requirements 2.1, 2.3)
    - **Property 21: Role update round-trip** (Validates: Requirements 7.3)

- [ ] 5. Cloudinary service and upload middleware
  - [x] 5.1 Implement `src/config/cloudinary.ts` and `src/services/cloudinary-service.ts`
    - Configure SDK from env; `uploadBuffer(buffer, type, mimeType)` streaming to Cloudinary with per-type folder and `resource_type` (video for VOICE, image otherwise), returning only `secure_url` + `publicId`
    - _Requirements: 8.1_
  - [x] 5.2 Implement upload middleware `src/middleware/upload.ts`
    - multer `memoryStorage` with `fileFilter` (allowed mime per type) and `limits.fileSize` (image/photo 5MB, voice 10MB); reject with 400 before any Cloudinary call
    - _Requirements: 4.5, 8.2_
  - [x] 5.3 Implement uploads module `src/modules/uploads/` (controller + routes)
    - `POST /api/uploads/image` (admin) uploading a single file and returning `{ url, publicId }`
    - _Requirements: 8.1_
  - [ ]* 5.4 Write tests for upload validation
    - **Property 13: Upload validation rejection** — bad mime/oversize → 400 before upload (Validates: Requirements 4.5, 8.2)

- [ ] 6. Vegetable catalog and cart
  - [x] 6.1 Implement `src/utils/derive-status.ts`
    - Pure function deriving "Out" / "Low Stock" / "Active" from `stockKg` and `lowStockThreshold`
    - _Requirements: 7.6_
  - [x] 6.2 Define vegetable Zod schemas `src/modules/vegetables/vegetables.schemas.ts`
    - create/update fields, catalog query (`search`, `category`, `status`, `page`, `pageSize`)
    - _Requirements: 3.1, 3.2, 3.3, 7.2_
  - [x] 6.3 Implement `src/modules/vegetables/vegetables.service.ts`
    - list (case-insensitive name search, category/derived-status filter, pagination), getById, create/update (with optional image upload via cloudinary-service), delete; attach derived `status` to DTOs
    - _Requirements: 3.1, 3.2, 3.3, 7.2, 7.6_
  - [x] 6.4 Implement vegetables controller and routes (multipart + audit)
    - `GET /`, `GET /:id` (public); `POST /`, `PATCH /:id`, `DELETE /:id` (admin, audited) using upload middleware
    - _Requirements: 3.1, 7.2_
  - [ ]* 6.5 Write property tests for catalog
    - **Property 6: Catalog DTO completeness** (Validates: Requirements 3.1)
    - **Property 7: Search correctness** (Validates: Requirements 3.2)
    - **Property 8: Filter correctness** (Validates: Requirements 3.3)
    - **Property 20: Vegetable CRUD persistence** (Validates: Requirements 7.2)
    - **Property 22: Derived stock status function** (Validates: Requirements 7.6)
  - [x] 6.6 Implement cart module `src/modules/cart/` (schemas, service, controller, routes)
    - Persist per-customer cart items; `GET /`, `POST /items`, `PATCH /items/:vegetableId`, `DELETE /items/:vegetableId`
    - _Requirements: 3.4_
  - [ ]* 6.7 Write property test for cart
    - **Property 9: Cart round-trip** (Validates: Requirements 3.4)

- [ ] 7. Checkpoint - data, auth, and catalog
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Orders module and lifecycle
  - [x] 8.1 Implement `src/utils/order-status.ts`
    - `ALLOWED_TRANSITIONS`, `STATUS_EVENT_MAP`, and `canTransition(from, to)`
    - _Requirements: 5.2_
  - [x] 8.2 Implement audit infrastructure `src/services/audit-service.ts` and `src/middleware/audit.ts`
    - `auditService.record(...)` writing AuditLog; `audit(action, entity)` middleware appending one entry on successful admin mutation
    - _Requirements: 11.7_
  - [x] 8.3 Define order Zod schemas `src/modules/orders/orders.schemas.ts`
    - cart order, text order, status update (`{ status, note? }`), list query
    - _Requirements: 4.1, 4.2, 5.2_
  - [x] 8.4 Implement `src/modules/orders/orders.service.ts`
    - cart order with atomic `$transaction` stock reservation + total computation; text order; voice/photo order creating Attachment from Cloudinary upload; initial SUBMITTED status + tracking entry; `updateStatus` validating transitions (409 on invalid) and writing tracking; list (own vs all), getById, tracking history, attachment URL retrieval
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 5.4, 7.4, 7.5_
  - [x] 8.5 Implement orders controller and routes (multipart + audit)
    - `POST /cart|/text|/voice|/photo`, `GET /`, `GET /:id`, `PATCH /:id/status` (admin, audited), `GET /:id/tracking`, `GET /:id/attachment` (admin)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.4, 7.4, 7.5_
  - [ ]* 8.6 Write property tests for orders
    - **Property 10: Order total invariant** (Validates: Requirements 4.1)
    - **Property 11: Text order round-trip** (Validates: Requirements 4.2)
    - **Property 12: Attachment stores only URL reference** (Validates: Requirements 4.3, 4.4, 8.1)
    - **Property 14: Order creation initial state** (Validates: Requirements 5.1)
    - **Property 15: Lifecycle transition validity** (Validates: Requirements 5.2, 7.4)
    - **Property 16: Tracking history reflects transitions** (Validates: Requirements 5.3, 5.4)
  - [ ]* 8.7 Write test for audit logging
    - **Property 26: Audit log per admin mutation** (Validates: Requirements 11.7)

- [ ] 9. Socket.IO realtime layer
  - [x] 9.1 Implement `src/sockets/events.ts` and `src/sockets/rooms.ts`
    - Event-name constants, lifecycle→event emit map, room-name helpers (`admin_room`, `customer_{id}`)
    - _Requirements: 6.2, 6.3_
  - [x] 9.2 Implement `src/sockets/io.ts` and wire into `src/index.ts`
    - Create Socket.IO `Server` on the shared HTTP server with CORS = `FRONTEND_ORIGIN`; JWT handshake middleware; on connect, join `admin_room` (admins) and `customer_{userId}`; export `emitToCustomer` / `emitToAdmins`
    - _Requirements: 6.1_
  - [x] 9.3 Wire socket emits into order and notification flows
    - Emit `newOrder` to `admin_room` on order creation; emit mapped lifecycle event to `customer_{customerId}` on status change (edit orders.service); emit `newNotification` from notification creation
    - _Requirements: 6.2, 6.3, 6.4_
  - [ ]* 9.4 Write tests for socket behavior
    - **Property 17: Socket room assignment by role** (Validates: Requirements 6.1)
    - **Property 18: Lifecycle-to-event mapping** (Validates: Requirements 6.3)

- [ ] 10. Notifications module
  - [x] 10.1 Implement `src/modules/notifications/notifications.service.ts`
    - create (persist + emit `newNotification`), list for user, mark one read, mark all read
    - _Requirements: 6.4_
  - [x] 10.2 Implement notifications controller and routes
    - `GET /`, `PATCH /:id/read`, `PATCH /read-all`
    - _Requirements: 6.4_
  - [ ]* 10.3 Write unit tests for notifications service
    - Test create→emit and read-state transitions
    - _Requirements: 6.4_

- [ ] 11. Inventory module
  - [x] 11.1 Implement `src/modules/inventory/inventory.service.ts`
    - list vegetables with derived status; `alerts` partitioning low-stock vs out-of-stock using `derive-status`
    - _Requirements: 7.6_
  - [x] 11.2 Implement inventory controller and routes (admin)
    - `GET /` and `GET /alerts`
    - _Requirements: 7.6_
  - [ ]* 11.3 Write unit tests for inventory alerts
    - Verify low/out thresholds against derived status
    - _Requirements: 7.6_

- [ ] 12. Point-of-Sale module
  - [x] 12.1 Implement invoice generation `src/services/invoice-service.ts`
    - Generate a PDF invoice stream with pdfkit (items, quantities, INR totals, invoice number)
    - _Requirements: 9.2_
  - [x] 12.2 Define POS Zod schemas `src/modules/pos/pos.schemas.ts`
    - sale items payload, sales list query (`from`, `to`)
    - _Requirements: 9.1_
  - [x] 12.3 Implement `src/modules/pos/pos.service.ts`
    - atomic `$transaction` sale: per-line stock check (400 + full rollback on over-stock), decrement stock, compute total, unique `invoiceNo`; list and getById
    - _Requirements: 9.1, 9.3, 9.4_
  - [x] 12.4 Implement POS controller and routes (admin + audited)
    - `POST /sales`, `GET /sales`, `GET /sales/:id`, `GET /sales/:id/invoice.pdf` (streams `application/pdf`)
    - _Requirements: 9.1, 9.2_
  - [ ]* 12.5 Write property tests for POS
    - **Property 23: POS sale items and total invariant** (Validates: Requirements 9.1)
    - **Property 24: POS stock reduction invariant** (Validates: Requirements 9.3)
    - **Property 25: POS over-stock atomic rejection** (Validates: Requirements 9.4)

- [ ] 13. Dashboard metrics module
  - [x] 13.1 Implement `src/modules/dashboard/dashboard.service.ts`
    - Aggregate total/pending/approved/delivered order counts, customer count, vegetable count, and total revenue (sum of DELIVERED order totals in INR)
    - _Requirements: 7.1_
  - [x] 13.2 Implement dashboard controller and routes (admin)
    - `GET /metrics`
    - _Requirements: 7.1_
  - [ ]* 13.3 Write property test for dashboard aggregation
    - **Property 19: Dashboard metrics aggregation** (Validates: Requirements 7.1)

- [ ] 14. Security hardening and route assembly
  - [x] 14.1 Implement auth rate limiting `src/middleware/rate-limit.ts`
    - `express-rate-limit` applied to `/api/auth/*` returning 429 when exceeded
    - _Requirements: 11.3_
  - [x] 14.2 Integrate security middleware and mount all routers in `src/app.ts`
    - Apply `helmet`, `cors({ origin: FRONTEND_ORIGIN, credentials: true })`, JSON parsing, auth rate limiter; mount auth, users, vegetables, cart, orders, inventory, pos, dashboard, notifications, uploads routers under `/api`; keep error handler last
    - _Requirements: 11.2, 11.3, 11.4, 11.7_
  - [ ]* 14.3 Write integration tests for security controls
    - Helmet headers present; CORS rejects non-allowed origin; auth rate limit returns 429
    - _Requirements: 11.2, 11.3, 11.4

- [ ] 15. Checkpoint - backend complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 16. Frontend API layer (typed client, types, hooks, socket)
  - [x] 16.1 Add frontend env and expand domain types
    - Add `VITE_API_BASE_URL` usage and `.env.example`; expand `src/types/index.ts` with Role, Category, Freshness, OrderType, OrderStatus, AttachmentType and DTOs (User/Profile, Vegetable w/ derived status, Order, OrderItem, Attachment, OrderTracking, Notification, POSSale, POSItem)
    - _Requirements: 12.2, 12.4_
  - [x] 16.2 Implement `src/lib/api-client.ts`
    - fetch wrapper attaching access token, transparent single 401→`/api/auth/refresh` retry, FormData handling, standard error parsing; `get/post/patch/del` helpers
    - _Requirements: 12.1, 12.4_
  - [x] 16.3 Implement socket client `src/lib/api/socket.ts`
    - Connect with JWT handshake to `VITE_API_BASE_URL`, subscribe to lifecycle/notification events and invalidate React Query caches
    - _Requirements: 6.3, 6.4, 12.1_
  - [x] 16.4 Implement auth and profile hooks `src/lib/api/auth.ts`, `src/lib/api/profile.ts`
    - `useLogin`, `useRegister`, `useForgotPassword`; `useProfile`, `useUpdateProfile`
    - _Requirements: 12.1_
  - [x] 16.5 Implement catalog and inventory hooks `src/lib/api/vegetables.ts`, `src/lib/api/inventory.ts`
    - `useVegetables`, `useVegetable`, `useCreate/Update/DeleteVegetable`, `useAddToCart`; `useInventory`, `useInventoryAlerts`
    - _Requirements: 12.1_
  - [x] 16.6 Implement order hooks `src/lib/api/orders.ts`
    - `useCreateCartOrder`, `useCreateTextOrder`, `useCreateVoiceOrder`, `useCreatePhotoOrder`, `useOrders`, `useOrder`, `useOrderTracking`, `useUpdateOrderStatus`, `useOrderAttachment`
    - _Requirements: 12.1_
  - [x] 16.7 Implement POS, dashboard, notification hooks `src/lib/api/pos.ts`, `src/lib/api/dashboard.ts`, `src/lib/api/notifications.ts`
    - `usePosSales`/`useCreatePosSale`/invoice; `useDashboardMetrics`; `useNotifications`, `useMarkRead`, `useMarkAllRead`
    - _Requirements: 12.1_

- [ ] 17. Frontend route cutover (replace mock data with hooks)
  - [ ] 17.1 Wire auth and profile routes
    - `src/routes/auth.tsx` → auth hooks; `src/routes/profile.tsx` → profile hooks
    - _Requirements: 12.1, 12.3_
  - [ ] 17.2 Wire home and catalog routes
    - `src/routes/home.tsx` → `useVegetables`(+metrics if admin); `src/routes/catalog.tsx` → search/filter/pagination + `useAddToCart`
    - _Requirements: 12.1, 12.3_
  - [ ] 17.3 Wire order and tracking routes
    - `src/routes/order.tsx` → multi-modal order hooks; `src/routes/tracking.tsx` → `useOrder`/`useOrderTracking` + socket events
    - _Requirements: 12.1, 12.3_
  - [ ] 17.4 Wire notifications route
    - `src/routes/notifications.tsx` → `useNotifications`/`useMarkRead` + socket `newNotification`
    - _Requirements: 12.1, 12.3_
  - [ ] 17.5 Wire admin dashboard and inventory routes
    - `src/routes/admin.tsx` → `useDashboardMetrics` + socket `newOrder`; `src/routes/admin.inventory.tsx` → inventory + vegetable CRUD hooks
    - _Requirements: 12.1, 12.3_
  - [ ] 17.6 Wire admin orders and customers routes
    - `src/routes/admin.orders.tsx` → `useOrders`/`useUpdateOrderStatus`/`useOrderAttachment`; `src/routes/admin.customers.tsx` → `useUsers`/`useUpdateUserRole`
    - _Requirements: 12.1, 12.3_
  - [ ] 17.7 Complete cutover by removing mock data
    - Delete `src/lib/mock-data.ts` and remove every import/reference to it across the app (no fallback to mock sources)
    - _Requirements: 12.3_

- [ ] 18. Cross-cutting integration tests
  - [ ]* 18.1 Write auth→order→lifecycle integration test
    - Register/login, create cart order (stock reserved atomically), advance status through valid transitions, assert tracking history and emitted events
    - _Requirements: 4.1, 5.1, 5.2, 5.3, 6.3_
  - [ ]* 18.2 Write POS + inventory integration test
    - Create POS sale reducing stock, assert invoice and that inventory alerts reflect the new stock status
    - _Requirements: 9.1, 9.3, 9.4, 7.6_

- [ ] 19. Deployment configuration
  - [x] 19.1 Add backend `server/.env.example`
    - Document all required server env vars (DATABASE_URL, JWT secrets/TTLs, Cloudinary, FRONTEND_ORIGIN, PORT)
    - _Requirements: 13.2, 13.3_
  - [x] 19.2 Add deployment notes to README
    - Railway backend deploy (bun install/build, migrate-then-start, managed PostgreSQL) and Vercel frontend deploy with `VITE_API_BASE_URL`
    - _Requirements: 13.3, 13.4_

- [ ] 20. Final checkpoint - full system
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP; core implementation tasks are never optional.
- Each task references specific requirement clauses for traceability; property test tasks additionally reference the numbered Correctness Property they validate.
- Atomic stock operations (order reservation, POS reduction) use Prisma `$transaction` so failures roll back fully.
- The cutover (17.7) must run only after every route has been wired to hooks.
- Language is TypeScript across backend and frontend; bun is the backend package manager.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4"] },
    { "id": 2, "tasks": ["1.5", "2.1", "16.1"] },
    { "id": 3, "tasks": ["2.2", "3.1", "3.3", "5.1", "6.1", "8.1", "16.2"] },
    { "id": 4, "tasks": ["2.3", "3.2", "5.2", "8.2", "16.3", "16.4"] },
    { "id": 5, "tasks": ["3.4", "4.1", "6.2", "8.3", "12.1", "12.2", "9.1", "16.5", "16.6", "16.7"] },
    { "id": 6, "tasks": ["3.5", "5.3", "9.2", "14.1", "17.1", "17.2"] },
    { "id": 7, "tasks": ["3.6", "4.2", "6.3", "8.4", "10.1", "11.1", "12.3", "13.1", "17.3", "17.4", "17.5"] },
    { "id": 8, "tasks": ["4.3", "6.4", "8.5", "9.3", "10.2", "11.2", "12.4", "13.2", "6.6", "17.6"] },
    { "id": 9, "tasks": ["14.2", "3.7", "3.8", "4.4", "5.4", "6.5", "8.6", "8.7", "9.4", "10.3", "11.3", "12.5", "13.3", "17.7", "19.1", "19.2"] },
    { "id": 10, "tasks": ["6.7", "14.3", "18.1", "18.2"] }
  ]
}
```
