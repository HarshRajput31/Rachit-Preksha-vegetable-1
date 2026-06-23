import {
  Prisma,
  type Attachment,
  type Order,
  type OrderItem,
  type OrderStatus,
  type OrderTracking,
  type Vegetable,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { badRequest, conflict, forbidden, notFound } from "../../utils/errors.js";
import { canTransition, STATUS_EVENT_MAP } from "../../utils/order-status.js";
import { uploadBuffer } from "../../services/cloudinary-service.js";
import { emitToAdmins, emitToCustomer } from "../../sockets/io.js";
import { SOCKET_EVENTS } from "../../sockets/events.js";
import { createNotification } from "../notifications/notifications.service.js";
import type { CartOrderInput, ListOrdersQuery } from "./orders.schemas.js";

/**
 * Orders service.
 *
 * Handles multi-modal order creation (cart, text, voice, photo), lifecycle
 * status transitions, and read endpoints (list, detail, tracking history,
 * attachment URL). Stock-reserving cart orders and status updates run inside
 * Prisma `$transaction`s for atomicity (Requirements 4.x, 5.x).
 *
 * Realtime: order creation emits `newOrder` to admins; status changes emit the
 * mapped lifecycle event to the owning customer and persist a notification.
 * Socket emits go through `sockets/io` so this service never imports the
 * realtime server directly (no circular dependency).
 */

/** An uploaded media file forwarded from the upload middleware. */
export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

/** Identifies the requester for ownership/role-scoped reads. */
export interface Requester {
  id: string;
  role: "CUSTOMER" | "ADMIN";
}

export interface OrderItemDTO {
  id: string;
  vegetableId: string;
  vegetableName?: string;
  quantityKg: number;
  unitPrice: number;
}

export interface AttachmentDTO {
  id: string;
  type: Attachment["type"];
  url: string;
  publicId: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

export interface TrackingDTO {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: Date;
}

export interface OrderDTO {
  id: string;
  customerId: string;
  type: Order["type"];
  status: OrderStatus;
  total: number;
  textContent: string | null;
  items: OrderItemDTO[];
  attachments: AttachmentDTO[];
  tracking: TrackingDTO[];
  createdAt: Date;
  updatedAt: Date;
}

type OrderItemWithVeg = OrderItem & { vegetable?: Vegetable | null };
type FullOrder = Order & {
  items?: OrderItemWithVeg[];
  attachments?: Attachment[];
  tracking?: OrderTracking[];
};

function toOrderItemDTO(item: OrderItemWithVeg): OrderItemDTO {
  return {
    id: item.id,
    vegetableId: item.vegetableId,
    vegetableName: item.vegetable?.name,
    quantityKg: item.quantityKg.toNumber(),
    unitPrice: item.unitPrice.toNumber(),
  };
}

function toAttachmentDTO(att: Attachment): AttachmentDTO {
  return {
    id: att.id,
    type: att.type,
    url: att.cloudinaryUrl,
    publicId: att.publicId,
    mimeType: att.mimeType,
    sizeBytes: att.sizeBytes,
    createdAt: att.createdAt,
  };
}

function toTrackingDTO(t: OrderTracking): TrackingDTO {
  return { id: t.id, status: t.status, note: t.note, createdAt: t.createdAt };
}

function toOrderDTO(order: FullOrder): OrderDTO {
  return {
    id: order.id,
    customerId: order.customerId,
    type: order.type,
    status: order.status,
    total: order.total.toNumber(),
    textContent: order.textContent,
    items: (order.items ?? []).map(toOrderItemDTO),
    attachments: (order.attachments ?? []).map(toAttachmentDTO),
    tracking: (order.tracking ?? []).map(toTrackingDTO),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

const FULL_INCLUDE = {
  items: { include: { vegetable: true } },
  attachments: true,
  tracking: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.OrderInclude;

/** Announces a newly created order to all admins. */
function announceNewOrder(order: OrderDTO): void {
  emitToAdmins(SOCKET_EVENTS.NEW_ORDER, {
    orderId: order.id,
    customerId: order.customerId,
    type: order.type,
    status: order.status,
    total: order.total,
    createdAt: order.createdAt,
  });
}

/**
 * Creates a cart order with atomic stock reservation. Within a single
 * transaction it verifies stock for each line, decrements it, accumulates the
 * total from `quantityKg * unitPrice`, and creates the Order (type CART,
 * status SUBMITTED) with its items and an initial SUBMITTED tracking entry.
 * Insufficient stock for any line rolls back the whole order (400).
 */
export async function createCartOrder(
  customerId: string,
  input: CartOrderInput,
): Promise<OrderDTO> {
  const order = await prisma.$transaction(async (tx) => {
    let total = new Prisma.Decimal(0);
    const itemData: Prisma.OrderItemCreateWithoutOrderInput[] = [];

    for (const line of input.items) {
      const veg = await tx.vegetable.findUnique({ where: { id: line.vegetableId } });
      if (!veg) throw notFound(`Vegetable not found: ${line.vegetableId}`);
      if (veg.stockKg.lessThan(line.quantityKg)) {
        throw badRequest(`Insufficient stock for ${veg.name}`);
      }
      await tx.vegetable.update({
        where: { id: veg.id },
        data: { stockKg: { decrement: line.quantityKg } },
      });
      const unitPrice = veg.pricePerKg;
      total = total.plus(unitPrice.times(line.quantityKg));
      itemData.push({
        vegetable: { connect: { id: veg.id } },
        quantityKg: new Prisma.Decimal(line.quantityKg),
        unitPrice,
      });
    }

    return tx.order.create({
      data: {
        customerId,
        type: "CART",
        status: "SUBMITTED",
        total,
        items: { create: itemData },
        tracking: { create: { status: "SUBMITTED" } },
      },
      include: FULL_INCLUDE,
    });
  });

  const dto = toOrderDTO(order);
  announceNewOrder(dto);
  return dto;
}

/**
 * Creates a free-text order (type TEXT, status SUBMITTED) with an initial
 * tracking entry. No stock is reserved.
 */
export async function createTextOrder(
  customerId: string,
  textContent: string,
): Promise<OrderDTO> {
  const order = await prisma.order.create({
    data: {
      customerId,
      type: "TEXT",
      status: "SUBMITTED",
      textContent,
      tracking: { create: { status: "SUBMITTED" } },
    },
    include: FULL_INCLUDE,
  });

  const dto = toOrderDTO(order);
  announceNewOrder(dto);
  return dto;
}

/**
 * Creates a voice (type VOICE) or photo (type PHOTO) order. The uploaded
 * buffer is streamed to Cloudinary first; only the returned URL/publicId is
 * persisted as an Attachment alongside the order and its initial tracking
 * entry. No binary content touches the database (Requirements 4.3, 4.4, 8.1).
 */
async function createMediaOrder(
  customerId: string,
  kind: "VOICE" | "PHOTO",
  file: UploadedFile,
): Promise<OrderDTO> {
  const { url, publicId } = await uploadBuffer(file.buffer, kind, file.mimetype);

  const order = await prisma.order.create({
    data: {
      customerId,
      type: kind,
      status: "SUBMITTED",
      attachments: {
        create: {
          user: { connect: { id: customerId } },
          type: kind,
          cloudinaryUrl: url,
          publicId,
          mimeType: file.mimetype,
          sizeBytes: file.size,
        },
      },
      tracking: { create: { status: "SUBMITTED" } },
    },
    include: FULL_INCLUDE,
  });

  const dto = toOrderDTO(order);
  announceNewOrder(dto);
  return dto;
}

/** Creates a voice order from an uploaded audio file. */
export function createVoiceOrder(customerId: string, file: UploadedFile): Promise<OrderDTO> {
  return createMediaOrder(customerId, "VOICE", file);
}

/** Creates a photo order from an uploaded image file. */
export function createPhotoOrder(customerId: string, file: UploadedFile): Promise<OrderDTO> {
  return createMediaOrder(customerId, "PHOTO", file);
}

/**
 * Lists orders. Customers see only their own; admins see all and may filter by
 * status and/or customerId.
 */
export async function list(requester: Requester, query: ListOrdersQuery): Promise<OrderDTO[]> {
  const where: Prisma.OrderWhereInput = {};

  if (requester.role === "ADMIN") {
    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
  } else {
    where.customerId = requester.id;
  }

  const orders = await prisma.order.findMany({
    where,
    include: FULL_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toOrderDTO);
}

/** Loads an order, enforcing that non-admins may only access their own. */
async function loadOwnedOrder(orderId: string, requester: Requester): Promise<FullOrder> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: FULL_INCLUDE,
  });
  if (!order) throw notFound("Order not found");
  if (requester.role !== "ADMIN" && order.customerId !== requester.id) {
    throw forbidden("You do not have access to this order");
  }
  return order;
}

/** Returns a full order (items, attachments, tracking), ownership-scoped. */
export async function getById(orderId: string, requester: Requester): Promise<OrderDTO> {
  const order = await loadOwnedOrder(orderId, requester);
  return toOrderDTO(order);
}

/** Returns an order's tracking history in chronological order. */
export async function getTracking(
  orderId: string,
  requester: Requester,
): Promise<TrackingDTO[]> {
  await loadOwnedOrder(orderId, requester);
  const tracking = await prisma.orderTracking.findMany({
    where: { orderId },
    orderBy: { createdAt: "asc" },
  });
  return tracking.map(toTrackingDTO);
}

/**
 * Returns the Cloudinary URL of an order's attachment (admin download).
 * Throws 404 when the order has no attachment.
 */
export async function getAttachmentUrl(orderId: string): Promise<{ url: string }> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Order not found");

  const attachment = await prisma.attachment.findFirst({
    where: { orderId },
    orderBy: { createdAt: "desc" },
  });
  if (!attachment) throw notFound("Order has no attachment");
  return { url: attachment.cloudinaryUrl };
}

/**
 * Advances an order's status. Rejects invalid lifecycle transitions with 409.
 * The status update and the tracking entry are written in one transaction.
 * On success the mapped lifecycle event is emitted to the owning customer and
 * a notification is persisted (which itself emits `newNotification`).
 */
export async function updateStatus(
  orderId: string,
  to: OrderStatus,
  note?: string,
): Promise<OrderDTO> {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) throw notFound("Order not found");

  if (!canTransition(existing.status, to)) {
    throw conflict(`Invalid transition ${existing.status} -> ${to}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const o = await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.orderTracking.create({ data: { orderId, status: to, note } });
    return o;
  });

  // Reload with full relations so the returned DTO includes the new tracking entry.
  const refreshed = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: FULL_INCLUDE,
  });
  const dto = toOrderDTO(refreshed);

  const event = STATUS_EVENT_MAP[to];
  if (event) {
    emitToCustomer(updated.customerId, event, { orderId, status: to });
    await createNotification({
      userId: updated.customerId,
      type: "ORDER_STATUS",
      title: "Order update",
      body: `Your order is now ${to.replace(/_/g, " ").toLowerCase()}.`,
    });
  }

  return dto;
}
