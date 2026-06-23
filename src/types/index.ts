/**
 * FreshVeg Connect — frontend domain types.
 *
 * These types mirror the backend response DTOs (see `server/src/modules/*`).
 * Enum string values are kept identical to the backend Prisma enums (e.g.
 * `OrderStatus = "SUBMITTED"`, `Category = "LEAFY"`) so values round-trip
 * without translation. Date fields are typed as `string` because they arrive
 * as ISO-8601 strings over JSON.
 *
 * Display-label helpers translate the backend enum values into the
 * human-friendly labels the UI renders.
 */

// ---------------------------------------------------------------------------
// Enums / unions (string values aligned with backend Prisma enums)
// ---------------------------------------------------------------------------

export type Role = "CUSTOMER" | "ADMIN";

export type Category = "LEAFY" | "ROOT" | "FRUITS" | "HERBS";

export type Freshness = "PREMIUM" | "FRESH" | "DAILY";

export type OrderType = "CART" | "TEXT" | "VOICE" | "PHOTO";

export type OrderStatus =
  | "SUBMITTED"
  | "VIEWED"
  | "VOICE_REVIEWED"
  | "PHOTO_REVIEWED"
  | "APPROVED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED";

export type AttachmentType = "VOICE" | "PHOTO" | "IMAGE";

/** Derived (never persisted) vegetable stock status. */
export type StockStatus = "Active" | "Low Stock" | "Out";

// ---------------------------------------------------------------------------
// Entity DTOs
// ---------------------------------------------------------------------------

/** Public-safe user / profile (never includes password or token hashes). */
export interface User {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  address: string | null;
  phone: string;
  altPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Profile is an alias of the public user shape. */
export type Profile = User;

export interface Vegetable {
  id: string;
  name: string;
  emoji: string;
  pricePerKg: number;
  stockKg: number;
  category: Category;
  freshness: Freshness;
  lowStockThreshold: number;
  imageUrl: string | null;
  imagePublicId: string | null;
  status: StockStatus;
  createdAt: string;
  updatedAt: string;
}

/** Paginated catalog response: `GET /api/vegetables`. */
export interface VegetablePage {
  items: Vegetable[];
  page: number;
  total: number;
}

export interface OrderItem {
  id: string;
  vegetableId: string;
  vegetableName?: string;
  quantityKg: number;
  unitPrice: number;
}

export interface Attachment {
  id: string;
  type: AttachmentType;
  url: string;
  publicId: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface OrderTracking {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  customerId: string;
  type: OrderType;
  status: OrderStatus;
  total: number;
  textContent: string | null;
  items: OrderItem[];
  attachments: Attachment[];
  tracking: OrderTracking[];
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface POSItem {
  id: string;
  vegetableId: string;
  vegetableName?: string;
  quantityKg: number;
  unitPrice: number;
  lineTotal: number;
}

export interface POSSale {
  id: string;
  operatorId: string;
  invoiceNo: string;
  total: number;
  items: POSItem[];
  createdAt: string;
}

export interface DashboardMetrics {
  totalOrders: number;
  pendingOrders: number;
  approvedOrders: number;
  deliveredOrders: number;
  customerCount: number;
  vegetableCount: number;
  totalRevenue: number;
}

/** A single persisted cart line with its embedded vegetable DTO. */
export interface CartItem {
  vegetableId: string;
  quantityKg: number;
  vegetable: Vegetable;
}

export interface Cart {
  items: CartItem[];
}

/** Inventory alerts split by derived status: `GET /api/inventory/alerts`. */
export interface InventoryAlerts {
  lowStock: Vegetable[];
  outOfStock: Vegetable[];
}

// ---------------------------------------------------------------------------
// Auth payloads / responses
// ---------------------------------------------------------------------------

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  altPhone?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface UpdateProfilePayload {
  fullName?: string;
  address?: string;
  phone: string;
  altPhone?: string;
}

// ---------------------------------------------------------------------------
// Query / request shapes
// ---------------------------------------------------------------------------

export interface CatalogQuery {
  search?: string;
  category?: Category;
  status?: StockStatus;
  page?: number;
  pageSize?: number;
}

export interface OrdersQuery {
  status?: OrderStatus;
  customerId?: string;
}

export interface UsersQuery {
  role?: Role;
  search?: string;
}

export interface PosSalesQuery {
  from?: string;
  to?: string;
}

export interface CartOrderLine {
  vegetableId: string;
  quantityKg: number;
}

export interface CreatePosSaleLine {
  vegetableId: string;
  quantityKg: number;
}

// ---------------------------------------------------------------------------
// Display-label helpers
// ---------------------------------------------------------------------------

export const CATEGORY_LABELS: Record<Category, string> = {
  LEAFY: "Leafy",
  ROOT: "Root",
  FRUITS: "Fruits",
  HERBS: "Herbs",
};

export const FRESHNESS_LABELS: Record<Freshness, string> = {
  PREMIUM: "Premium",
  FRESH: "Fresh",
  DAILY: "Daily",
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  CART: "Cart",
  TEXT: "Text",
  VOICE: "Voice",
  PHOTO: "Photo",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  SUBMITTED: "Submitted",
  VIEWED: "Viewed",
  VOICE_REVIEWED: "Voice Reviewed",
  PHOTO_REVIEWED: "Photo Reviewed",
  APPROVED: "Approved",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
};

/** Ordered lifecycle stages, useful for rendering tracking timelines. */
export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  "SUBMITTED",
  "VIEWED",
  "APPROVED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export function categoryLabel(category: Category): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function freshnessLabel(freshness: Freshness): string {
  return FRESHNESS_LABELS[freshness] ?? freshness;
}

export function orderTypeLabel(type: OrderType): string {
  return ORDER_TYPE_LABELS[type] ?? type;
}

export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}
