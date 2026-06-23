# Requirements Document

## Introduction

FreshVeg Connect Backend is a standalone Node.js + Express + TypeScript service, located in a `/server` folder within this monorepo, that powers the existing TanStack Start frontend. It provides authentication, vegetable catalog, multi-modal ordering (cart, text, voice, photo), order lifecycle tracking, realtime notifications via Socket.IO, an admin management suite, point-of-sale (POS) walk-in sales, and media storage via Cloudinary. The system performs a FULL CUTOVER: the frontend stops using mock data entirely and depends on the backend with a seeded PostgreSQL database. The backend deploys to Railway with managed PostgreSQL; the frontend deploys to Vercel. Currency is Indian Rupee (₹).

## Glossary

- **Backend**: The Node.js + Express + TypeScript API service in the `/server` folder.
- **Frontend**: The existing TanStack Start (Vite + React 19) client application.
- **Customer**: An authenticated user with the Customer role who browses and places orders.
- **Admin**: An authenticated user with the Admin role who manages catalog, orders, customers, and POS.
- **JWT**: JSON Web Token used for authentication, consisting of an access token and a refresh token.
- **RBAC**: Role-Based Access Control restricting endpoints by Customer or Admin role.
- **Order**: A customer purchase request created via cart, text, voice, or photo input.
- **Attachment**: A stored media file (voice note or photo) associated with an order or customer, referenced by Cloudinary URL.
- **OrderTracking**: The record of status transitions in an order's lifecycle.
- **Socket_Service**: The Socket.IO realtime layer managing rooms `admin_room` and `customer_{customerId}`.
- **Cloudinary**: The external media storage provider; the Backend stores only returned URLs.
- **POS_Service**: The point-of-sale module for in-person walk-in sales.
- **Prisma**: The ORM managing the PostgreSQL schema, migrations, and seed data.
- **API_Base_URL**: The configurable environment variable the Frontend uses to reach the Backend.

## Requirements

### Requirement 1: Authentication

**User Story:** As a Customer, I want to register, log in, and recover my account, so that I can securely access ordering features.

#### Acceptance Criteria

1. WHEN a user submits registration data with email, password, full name, and phone number, THE Backend SHALL create a Customer account with the password hashed using bcrypt.
2. WHEN a user submits valid login credentials, THE Backend SHALL return a JWT access token and a JWT refresh token.
3. IF login credentials are invalid, THEN THE Backend SHALL return an HTTP 401 response without issuing tokens.
4. WHEN a user submits a valid refresh token, THE Backend SHALL issue a new JWT access token.
5. WHEN a user logs out, THE Backend SHALL invalidate the user's refresh token.
6. WHEN a user submits a forgot-password request for a registered email, THE Backend SHALL generate a password reset token.
7. THE Backend SHALL enforce RBAC by authorizing each protected endpoint against the Customer or Admin role.

### Requirement 2: Customer Profile

**User Story:** As a Customer, I want to manage my profile details, so that orders are delivered to the correct address and I can be contacted.

#### Acceptance Criteria

1. THE Backend SHALL store Customer profile fields full name, address, required phone number, and optional alternate phone number.
2. WHEN a Customer submits a profile update with a missing required phone number, THE Backend SHALL return an HTTP 400 validation error.
3. WHEN an authenticated Customer requests profile data, THE Backend SHALL return that Customer's profile.

### Requirement 3: Vegetable Catalog and Cart

**User Story:** As a Customer, I want to browse, search, and filter vegetables and add them to a cart, so that I can select items to order.

#### Acceptance Criteria

1. WHEN a Customer requests the catalog, THE Backend SHALL return available vegetables with name, image URL, price in INR, and stock quantity.
2. WHEN a Customer submits a search term, THE Backend SHALL return vegetables whose names match the search term.
3. WHEN a Customer applies a filter, THE Backend SHALL return vegetables matching the filter criteria.
4. WHEN a Customer adds a vegetable to the cart, THE Backend SHALL record the vegetable and quantity in the Customer's cart.

### Requirement 4: Multi-Modal Order Placement

**User Story:** As a Customer, I want to place orders via cart, text, voice, or photo, so that I can order in the way most convenient for me.

#### Acceptance Criteria

1. WHEN a Customer submits a cart order, THE Backend SHALL create an Order with associated OrderItems.
2. WHEN a Customer submits a text order, THE Backend SHALL create an Order containing the text content.
3. WHEN a Customer submits a voice order with an mp3, wav, or m4a file, THE Backend SHALL store the voice file via Cloudinary and create an Order with a voice Attachment.
4. WHEN a Customer submits a photo order via camera capture or file upload, THE Backend SHALL store the photo via Cloudinary and create an Order with a photo Attachment.
5. IF an uploaded order file exceeds the configured size limit or has an unsupported file type, THEN THE Backend SHALL reject the upload with an HTTP 400 error.

### Requirement 5: Order Lifecycle Tracking

**User Story:** As a Customer, I want to track my order's progress, so that I know its current status.

#### Acceptance Criteria

1. WHEN an Order is created, THE Backend SHALL set the order status to Submitted and record an OrderTracking entry.
2. WHEN an Admin advances an Order, THE Backend SHALL transition its status through the lifecycle values Submitted, Viewed, Voice Reviewed, Photo Reviewed, Approved, Preparing, Out For Delivery, and Delivered.
3. WHEN an Order status changes, THE Backend SHALL record an OrderTracking entry with the new status and timestamp.
4. WHEN a Customer requests an Order's tracking history, THE Backend SHALL return the recorded OrderTracking entries for that Order.

### Requirement 6: Realtime Notifications

**User Story:** As an Admin and Customer, I want realtime updates without refreshing the page, so that I see order activity immediately.

#### Acceptance Criteria

1. WHEN a client connects with valid authentication, THE Socket_Service SHALL join an Admin to `admin_room` and a Customer to `customer_{customerId}`.
2. WHEN a Customer creates an Order, THE Socket_Service SHALL emit a `newOrder` event to `admin_room`.
3. WHEN an Order status changes, THE Socket_Service SHALL emit the corresponding event from the set `orderViewed`, `voiceReviewed`, `photoReviewed`, `orderApproved`, `orderPreparing`, `outForDelivery`, and `orderDelivered` to `customer_{customerId}`.
4. WHEN a Notification is created for a user, THE Socket_Service SHALL emit a `newNotification` event to that user's room.

### Requirement 7: Admin Dashboard and Management

**User Story:** As an Admin, I want a dashboard and management tools, so that I can operate the business.

#### Acceptance Criteria

1. WHEN an Admin requests dashboard metrics, THE Backend SHALL return total orders, pending orders, approved orders, delivered orders, customer count, vegetable count, and total revenue in INR.
2. WHEN an Admin creates, updates, or deletes a vegetable, THE Backend SHALL persist the change including image URL, price in INR, and stock quantity.
3. WHEN an Admin assigns or removes the Admin role for a Customer, THE Backend SHALL update that user's role.
4. WHEN an Admin approves an Order or updates its status, THE Backend SHALL persist the status change and record an OrderTracking entry.
5. WHEN an Admin requests an Order's Attachment, THE Backend SHALL return the Cloudinary URL for download.
6. WHEN a vegetable's stock quantity reaches or falls below the low-stock threshold, THE Backend SHALL flag the vegetable as low-stock or out-of-stock in inventory responses.

### Requirement 8: Media Storage via Cloudinary

**User Story:** As the Backend, I want to store media in Cloudinary and keep only URLs, so that the database stays lightweight and media is served efficiently.

#### Acceptance Criteria

1. WHEN a vegetable image, voice note, or customer photo is uploaded, THE Backend SHALL upload the file to Cloudinary and store only the returned URL.
2. IF an uploaded file fails file-type validation or exceeds the configured size limit, THEN THE Backend SHALL reject the upload with an HTTP 400 error.

### Requirement 9: Point-of-Sale (POS)

**User Story:** As an Admin, I want to process walk-in sales and generate invoices, so that in-person purchases are recorded and stock stays accurate.

#### Acceptance Criteria

1. WHEN an Admin creates a POS sale with selected products and quantities, THE POS_Service SHALL record a POSSale with associated POSItems.
2. WHEN a POS sale is completed, THE POS_Service SHALL generate an invoice available for printing and PDF export.
3. WHEN a POS sale is completed, THE POS_Service SHALL reduce the stock quantity of each sold vegetable by the sold quantity.
4. IF a POS sale requests a quantity greater than available stock, THEN THE POS_Service SHALL reject the sale with an HTTP 400 error.

### Requirement 10: Data Model and Seeding

**User Story:** As a developer, I want a defined schema with migrations and seed data, so that the system runs against a populated database.

#### Acceptance Criteria

1. THE Prisma schema SHALL define the tables Users, Vegetables, Orders, OrderItems, Attachments, OrderTracking, Notifications, POSSales, POSItems, and AuditLogs.
2. THE Backend SHALL provide Prisma migrations that create the defined schema in PostgreSQL.
3. THE Backend SHALL provide a seed script that populates initial vegetables and at least one Admin user.

### Requirement 11: Security

**User Story:** As a system owner, I want security controls enforced, so that the application and data are protected.

#### Acceptance Criteria

1. THE Backend SHALL hash all stored passwords using bcrypt.
2. THE Backend SHALL apply Helmet security headers to all HTTP responses.
3. THE Backend SHALL enforce rate limiting on authentication endpoints.
4. THE Backend SHALL apply a CORS policy that permits requests only from the configured Frontend origin.
5. THE Backend SHALL validate all incoming request payloads using Zod schemas.
6. THE Backend SHALL access the database exclusively through Prisma to prevent SQL injection.
7. WHEN an Admin performs a create, update, or delete action, THE Backend SHALL record an entry in AuditLogs.

### Requirement 12: Frontend Integration and Cutover

**User Story:** As a frontend developer, I want a typed API client and full removal of mock data, so that the UI runs entirely on live backend data.

#### Acceptance Criteria

1. THE Frontend SHALL communicate with the Backend through a typed API client and React Query hooks.
2. THE Frontend SHALL expand its TypeScript types to model the full backend domain including order lifecycle, Attachments, OrderItems, OrderTracking, and RBAC roles.
3. THE Frontend SHALL remove all usage of mock data with no fallback to mock sources.
4. THE Frontend SHALL resolve the Backend endpoint from the configurable API_Base_URL environment variable.

### Requirement 13: Deployment Readiness

**User Story:** As an operator, I want the system ready for managed deployment, so that the backend and frontend run in production.

#### Acceptance Criteria

1. THE Backend SHALL run on the Node.js runtime and use bun as the package manager.
2. THE Backend SHALL read configuration including database connection, JWT secrets, Cloudinary credentials, and Frontend origin from environment variables.
3. THE Backend SHALL be deployable to Railway with a managed PostgreSQL database.
4. THE Frontend SHALL be deployable to Vercel using the configured API_Base_URL.
