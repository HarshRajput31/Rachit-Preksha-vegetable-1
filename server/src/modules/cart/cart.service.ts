import type { CartItem, Vegetable } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";
import { toVegetableDTO, type VegetableDTO } from "../vegetables/vegetables.service.js";

/**
 * Cart service.
 *
 * Persists a per-customer cart as `CartItem` rows (one per vegetable, quantity
 * updated in place). Each cart DTO embeds the referenced vegetable so the
 * frontend can render prices and stock status without a second fetch.
 */

export interface CartItemDTO {
  vegetableId: string;
  quantityKg: number;
  vegetable: VegetableDTO;
}

export interface CartDTO {
  items: CartItemDTO[];
}

type CartItemWithVegetable = CartItem & { vegetable: Vegetable };

function toCartItemDTO(item: CartItemWithVegetable): CartItemDTO {
  return {
    vegetableId: item.vegetableId,
    quantityKg: item.quantityKg.toNumber(),
    vegetable: toVegetableDTO(item.vegetable),
  };
}

/** Returns the customer's full cart (items with embedded vegetable DTOs). */
export async function getCart(userId: string): Promise<CartDTO> {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    include: { vegetable: true },
    orderBy: { createdAt: "asc" },
  });
  return { items: items.map(toCartItemDTO) };
}

/**
 * Adds (or replaces) a cart line for the given vegetable, setting its quantity.
 * Verifies the vegetable exists first (404 otherwise).
 */
export async function addItem(
  userId: string,
  vegetableId: string,
  quantityKg: number,
): Promise<CartDTO> {
  const veg = await prisma.vegetable.findUnique({ where: { id: vegetableId } });
  if (!veg) throw notFound("Vegetable not found");

  await prisma.cartItem.upsert({
    where: { userId_vegetableId: { userId, vegetableId } },
    create: { userId, vegetableId, quantityKg },
    update: { quantityKg },
  });

  return getCart(userId);
}

/** Updates the quantity of an existing cart line (404 when absent). */
export async function updateItem(
  userId: string,
  vegetableId: string,
  quantityKg: number,
): Promise<CartDTO> {
  const existing = await prisma.cartItem.findUnique({
    where: { userId_vegetableId: { userId, vegetableId } },
  });
  if (!existing) throw notFound("Cart item not found");

  await prisma.cartItem.update({
    where: { userId_vegetableId: { userId, vegetableId } },
    data: { quantityKg },
  });

  return getCart(userId);
}

/** Removes a cart line (404 when absent). */
export async function removeItem(userId: string, vegetableId: string): Promise<CartDTO> {
  const existing = await prisma.cartItem.findUnique({
    where: { userId_vegetableId: { userId, vegetableId } },
  });
  if (!existing) throw notFound("Cart item not found");

  await prisma.cartItem.delete({
    where: { userId_vegetableId: { userId, vegetableId } },
  });

  return getCart(userId);
}
