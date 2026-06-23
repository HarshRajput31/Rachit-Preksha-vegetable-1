# Requirements Document

## Introduction

FreshVeg Connect is a fresh-vegetable marketplace platform that connects customers with a vegetable retailer/operator. Customers browse a catalog of vegetables, place orders, and track those orders in real time. Operators (admins) manage inventory, fulfil orders, and communicate order status updates. The platform handles product media (images), real-time order/notification updates, and secure, role-based access.

This document captures the functional and non-functional requirements that the system architecture must satisfy. It is technology-aware (the target stack is Next.js 15, React, TypeScript, Tailwind CSS, ShadCN UI on the frontend; Node.js, Express.js, TypeScript on the backend; PostgreSQL with Prisma for persistence; Cloudinary for media; Socket.IO for real-time; and JWT for authentication) but focuses on *what* the system must do and the qualities it must exhibit. The concrete technical architecture (component design, folder structure, diagrams, service layer, API design, security design, scalability plan) will be elaborated in the design phase.

## Glossary

- **Platform**: The complete FreshVeg Connect system, comprising the Web_Client, the API_Service, the Realtime_Service, the Database, and the Media_Service.
- **Web_Client**: The Next.js/React frontend application that customers and operators interact with through a browser.
- **API_Service**: The Node.js/Express backend that exposes HTTP endpoints for catalog, ordering, inventory, account, and notification operations.
- **Realtime_Service**: The Socket.IO-based component that pushes real-time events (order status changes, stock changes, notifications) to connected clients.
- **Database**: The PostgreSQL datastore, accessed through the Prisma ORM, that persists users, products, inventory, orders, and notifications.
- **Media_Service**: The Cloudinary-backed component responsible for storing, transforming, and serving product images.
- **Auth_Service**: The component of the API_Service responsible for authentication and authorization using JSON Web Tokens (JWT).
- **Customer**: An authenticated end user who browses products and places and tracks orders.
- **Operator**: An authenticated administrative user (admin) who manages products, inventory, and orders. Also referred to as Admin.
- **Guest**: An unauthenticated visitor who has not signed in.
- **Product**: A vegetable offered for sale, with attributes including name, category, price per kilogram, freshness grade, and one or more images.
- **Inventory_Record**: The stock-on-hand (in kilograms) and availability status for a Product.
- **Order**: A customer request to purchase one or more Products in specified quantities, with an associated lifecycle status.
- **Order_Status**: The lifecycle state of an Order, one of: Pending, Approved, Preparing, Out_For_Delivery, Delivered, Cancelled.
- **Notification**: A message delivered to a user about an event such as an order status change or stock availability.
- **Access_Token**: A short-lived JWT that authorizes API requests.
- **Refresh_Token**: A long-lived credential used to obtain a new Access_Token without re-authentication.
- **Role**: The authorization level assigned to an authenticated user, one of: Customer, Operator.

## Requirements

### Requirement 1: User Registration and Authentication

**User Story:** As a Guest, I want to create an account and sign in, so that I can place and track orders securely.

#### Acceptance Criteria

1. WHEN a Guest submits a registration request with an email address and a password of at least 8 characters, THE Auth_Service SHALL create a Customer account and store the password as a salted hash.
2. IF a Guest submits a registration request with an email address that already belongs to an existing account, THEN THE Auth_Service SHALL reject the request and return a conflict error.
3. WHEN a registered user submits valid credentials, THE Auth_Service SHALL issue an Access_Token and a Refresh_Token.
4. IF a user submits invalid credentials, THEN THE Auth_Service SHALL reject the request and return an authentication error without indicating whether the email or the password was incorrect.
5. THE Access_Token SHALL expire within 15 minutes of issuance.
6. WHEN a client presents a valid Refresh_Token, THE Auth_Service SHALL issue a new Access_Token.
7. IF a client presents an expired or invalid Refresh_Token, THEN THE Auth_Service SHALL reject the request and return an authentication error.
8. WHEN an authenticated user submits a sign-out request, THE Auth_Service SHALL invalidate the associated Refresh_Token.

### Requirement 2: Authorization and Role-Based Access

**User Story:** As an Operator, I want administrative functions restricted to authorized users, so that customers cannot modify inventory or orders they do not own.

#### Acceptance Criteria

1. THE Auth_Service SHALL assign exactly one Role to each authenticated user.
2. WHEN a request is made to an operator-only endpoint, THE API_Service SHALL authorize the request only if the requester holds the Operator Role.
3. IF a Customer requests an operator-only endpoint, THEN THE API_Service SHALL reject the request and return an authorization error.
4. WHEN a Customer requests an Order resource, THE API_Service SHALL return the resource only if the Order belongs to the requesting Customer.
5. IF a request to a protected endpoint omits a valid Access_Token, THEN THE API_Service SHALL reject the request and return an authentication error.

### Requirement 3: Product Catalog Browsing

**User Story:** As a Customer, I want to browse and search the vegetable catalog, so that I can find products I want to buy.

#### Acceptance Criteria

1. WHEN a user requests the catalog, THE API_Service SHALL return the list of Products with name, category, price per kilogram, freshness grade, availability status, and image references.
2. WHEN a user requests the catalog filtered by a category, THE API_Service SHALL return only Products belonging to that category.
3. WHEN a user submits a search term, THE API_Service SHALL return Products whose name contains the search term, matched without case sensitivity.
4. WHERE the catalog contains more Products than the configured page size, THE API_Service SHALL return results in pages with a page size of 20 Products.
5. WHEN a Product has an Inventory_Record stock of 0 kilograms, THE API_Service SHALL report the availability status of that Product as Out_Of_Stock.

### Requirement 4: Product Media Management

**User Story:** As an Operator, I want to upload and manage product images, so that customers see accurate visual representations of products.

#### Acceptance Criteria

1. WHEN an Operator uploads a product image, THE Media_Service SHALL store the image and return a persistent media reference.
2. IF an uploaded file exceeds 5 megabytes or is not of type JPEG, PNG, or WEBP, THEN THE API_Service SHALL reject the upload and return a validation error.
3. WHEN the Web_Client requests a product image for display, THE Media_Service SHALL serve a size-optimized variant appropriate to the requested display context.
4. WHEN an Operator deletes a Product, THE Media_Service SHALL remove the associated stored images.
5. IF the Media_Service is unavailable during an upload, THEN THE API_Service SHALL return an error and SHALL NOT create a Product record that references a missing image.

### Requirement 5: Order Placement

**User Story:** As a Customer, I want to place an order for one or more vegetables, so that I can purchase the products I need.

#### Acceptance Criteria

1. WHEN a Customer submits an order containing one or more Products with quantities in kilograms, THE API_Service SHALL create an Order with Order_Status Pending.
2. IF a submitted order line requests a quantity greater than the available Inventory_Record stock for that Product, THEN THE API_Service SHALL reject the order and return an insufficient-stock error identifying the affected Product.
3. WHEN an Order is created, THE API_Service SHALL calculate the Order total as the sum of each line quantity multiplied by the Product price per kilogram.
4. WHEN an Order is successfully created, THE API_Service SHALL reserve the ordered quantities against the corresponding Inventory_Records within a single atomic transaction.
5. IF order creation fails after inventory reservation begins, THEN THE API_Service SHALL roll back all inventory changes for that Order.

### Requirement 6: Order Lifecycle Management

**User Story:** As an Operator, I want to advance orders through their fulfilment stages, so that customers receive their vegetables and can follow progress.

#### Acceptance Criteria

1. WHEN an Operator updates an Order_Status, THE API_Service SHALL permit the transition only if it follows the sequence Pending then Approved then Preparing then Out_For_Delivery then Delivered.
2. IF an Operator requests an Order_Status transition that does not follow the permitted sequence, THEN THE API_Service SHALL reject the transition and return a validation error.
3. WHEN an Operator cancels an Order whose Order_Status is Pending or Approved, THE API_Service SHALL set the Order_Status to Cancelled and SHALL release the reserved Inventory quantities back to the corresponding Inventory_Records.
4. THE API_Service SHALL record a timestamp for each Order_Status transition.
5. IF an Operator attempts to change the Order_Status of an Order whose status is Delivered or Cancelled, THEN THE API_Service SHALL reject the request and return a validation error.

### Requirement 7: Real-Time Order Tracking

**User Story:** As a Customer, I want to see my order status update without refreshing, so that I always know the current state of my delivery.

#### Acceptance Criteria

1. WHEN an authenticated Customer opens an Order tracking view, THE Realtime_Service SHALL establish a real-time connection scoped to that Customer.
2. WHEN an Order_Status transition occurs, THE Realtime_Service SHALL deliver an order-update event to the connected owner of that Order within 2 seconds of the transition.
3. IF a Customer attempts to subscribe to real-time events for an Order that the Customer does not own, THEN THE Realtime_Service SHALL reject the subscription.
4. WHEN a real-time connection is interrupted and re-established, THE Web_Client SHALL retrieve the current Order_Status from the API_Service so that displayed state reflects the latest transition.
5. WHILE a Customer has no active real-time connection, THE API_Service SHALL continue to persist Order_Status transitions so that they are available on the next request.

### Requirement 8: Inventory Management

**User Story:** As an Operator, I want to manage product stock levels, so that the catalog reflects what is actually available.

#### Acceptance Criteria

1. WHEN an Operator creates a Product, THE API_Service SHALL persist the Product with its name, category, price per kilogram, freshness grade, and an initial Inventory_Record stock value.
2. WHEN an Operator updates the stock value of an Inventory_Record, THE API_Service SHALL persist the new stock value.
3. WHEN an Inventory_Record stock value falls to or below the configured low-stock threshold of 100 kilograms and remains above 0, THE API_Service SHALL set the Product availability status to Low_Stock.
4. WHEN an Inventory_Record stock value changes, THE Realtime_Service SHALL deliver a stock-update event to connected Operator clients within 2 seconds.
5. THE API_Service SHALL reject any update that would set an Inventory_Record stock value below 0 and SHALL return a validation error.

### Requirement 9: Notifications

**User Story:** As a Customer, I want to receive notifications about my orders and product availability, so that I stay informed without checking the app constantly.

#### Acceptance Criteria

1. WHEN an Order owned by a Customer changes Order_Status, THE API_Service SHALL create a Notification addressed to that Customer.
2. WHEN a Notification is created for a connected user, THE Realtime_Service SHALL deliver the Notification to that user within 2 seconds.
3. WHEN a user requests their notifications, THE API_Service SHALL return the Notifications addressed to that user ordered from newest to oldest.
4. WHEN a user marks a Notification as read, THE API_Service SHALL persist the read state for that Notification.
5. WHILE a recipient user has no active real-time connection, THE API_Service SHALL persist created Notifications for retrieval when the user next requests them.

### Requirement 10: Account and Profile Management

**User Story:** As a Customer, I want to manage my profile and delivery details, so that my orders are delivered correctly.

#### Acceptance Criteria

1. WHEN an authenticated user requests their profile, THE API_Service SHALL return the user's account details excluding the stored password hash.
2. WHEN an authenticated user updates their profile contact and delivery-address fields with valid values, THE API_Service SHALL persist the updated values.
3. IF a profile update submits an email address already in use by another account, THEN THE API_Service SHALL reject the update and return a conflict error.
4. WHEN an authenticated user changes their password by providing a valid current password and a new password of at least 8 characters, THE Auth_Service SHALL store the new password as a salted hash and SHALL invalidate existing Refresh_Tokens for that user.

### Requirement 11: Performance and Responsiveness

**User Story:** As a Customer, I want the platform to respond quickly, so that browsing and ordering feel smooth.

#### Acceptance Criteria

1. WHEN the API_Service receives a catalog read request under a load of 100 concurrent requests, THE API_Service SHALL return a response within 400 milliseconds at the 95th percentile.
2. WHEN the API_Service receives an order placement request under a load of 100 concurrent requests, THE API_Service SHALL return a response within 800 milliseconds at the 95th percentile.
3. WHEN the Web_Client loads the catalog page, THE Web_Client SHALL render the initial above-the-fold content within 2.5 seconds on a connection of 10 megabits per second.
4. WHERE a catalog query filters or paginates Products, THE Database SHALL serve the query using an index on the filtered columns.

### Requirement 12: Scalability and Availability

**User Story:** As an Operator, I want the platform to remain available as usage grows, so that customers can order during peak demand.

#### Acceptance Criteria

1. THE API_Service SHALL be stateless with respect to client sessions so that requests can be served by any instance behind a load balancer.
2. WHERE multiple API_Service instances run concurrently, THE Realtime_Service SHALL deliver events to clients connected to any instance through a shared message backplane.
3. WHEN sustained request throughput exceeds the configured per-instance capacity, THE Platform SHALL support adding API_Service instances without code changes.
4. THE Platform SHALL maintain a monthly availability of at least 99.5 percent for catalog read operations.

### Requirement 13: Security and Data Protection

**User Story:** As a Customer, I want my data and account protected, so that I can trust the platform with my information.

#### Acceptance Criteria

1. THE Platform SHALL transmit all client-server traffic over TLS.
2. THE Auth_Service SHALL store user passwords only as salted hashes produced by a one-way password-hashing algorithm.
3. WHEN the API_Service receives input from a client, THE API_Service SHALL validate the input against a defined schema before processing it.
4. IF a request fails input validation, THEN THE API_Service SHALL reject the request and return a validation error describing the invalid fields.
5. WHEN a client exceeds 100 authentication requests from a single source within 15 minutes, THE Auth_Service SHALL reject further authentication requests from that source until the window resets.
6. THE API_Service SHALL exclude password hashes and Refresh_Tokens from all API responses.

### Requirement 14: Observability and Auditability

**User Story:** As an Operator, I want the platform to record key events and errors, so that issues can be diagnosed and order history can be reviewed.

#### Acceptance Criteria

1. WHEN the API_Service handles a request, THE API_Service SHALL emit a structured log entry containing the request method, path, response status, and duration.
2. IF the API_Service encounters an unhandled error, THEN THE API_Service SHALL log the error with a correlation identifier and return a generic error response that excludes internal implementation details.
3. THE API_Service SHALL record an audit entry for each Order_Status transition including the acting user identifier and a timestamp.
4. THE Platform SHALL retain Order audit entries for at least 12 months.
