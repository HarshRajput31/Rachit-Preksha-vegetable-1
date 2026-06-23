import type { Prisma, Vegetable } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";
import { deriveStatus, type StockStatus } from "../../utils/derive-status.js";
import { uploadBuffer } from "../../services/cloudinary-service.js";
import type {
  CatalogQuery,
  CreateVegetableInput,
  UpdateVegetableInput,
} from "./vegetables.schemas.js";

/**
 * Vegetable catalog service.
 *
 * Provides public catalog listing (search + category + derived-status filter,
 * paginated) and detail lookup, plus admin create/update/delete with optional
 * Cloudinary image upload. Derived stock `status` is attached to every DTO and
 * is never persisted (Requirement 7.6). Prisma `Decimal` money/quantity fields
 * are surfaced to clients as numbers.
 */

/** An uploaded image file forwarded from the upload middleware. */
export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
}

export interface VegetableDTO {
  id: string;
  name: string;
  emoji: string;
  pricePerKg: number;
  stockKg: number;
  category: Vegetable["category"];
  freshness: Vegetable["freshness"];
  lowStockThreshold: number;
  imageUrl: string | null;
  imagePublicId: string | null;
  status: StockStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogResult {
  items: VegetableDTO[];
  page: number;
  total: number;
}

export function toVegetableDTO(veg: Vegetable): VegetableDTO {
  const stockKg = veg.stockKg.toNumber();
  const lowStockThreshold = veg.lowStockThreshold.toNumber();
  return {
    id: veg.id,
    name: veg.name,
    emoji: veg.emoji,
    pricePerKg: veg.pricePerKg.toNumber(),
    stockKg,
    category: veg.category,
    freshness: veg.freshness,
    lowStockThreshold,
    imageUrl: veg.imageUrl,
    imagePublicId: veg.imagePublicId,
    status: deriveStatus(stockKg, lowStockThreshold),
    createdAt: veg.createdAt,
    updatedAt: veg.updatedAt,
  };
}

/**
 * Lists catalog vegetables. Search matches the name case-insensitively
 * (`contains`); the optional category filter is applied at the database level.
 * The derived-status filter is applied after DTO derivation (it depends on a
 * per-row comparison of stock vs threshold that cannot be expressed as a
 * simple column filter), so when a status filter is present the matching set
 * is materialized, filtered, then paginated in memory.
 */
export async function list(query: CatalogQuery): Promise<CatalogResult> {
  const where: Prisma.VegetableWhereInput = {};
  if (query.search) where.name = { contains: query.search, mode: "insensitive" };
  if (query.category) where.category = query.category;

  const skip = (query.page - 1) * query.pageSize;

  if (query.status) {
    const all = await prisma.vegetable.findMany({ where, orderBy: { name: "asc" } });
    const filtered = all
      .map(toVegetableDTO)
      .filter((dto) => dto.status === query.status);
    const items = filtered.slice(skip, skip + query.pageSize);
    return { items, page: query.page, total: filtered.length };
  }

  const [rows, total] = await Promise.all([
    prisma.vegetable.findMany({
      where,
      orderBy: { name: "asc" },
      skip,
      take: query.pageSize,
    }),
    prisma.vegetable.count({ where }),
  ]);

  return { items: rows.map(toVegetableDTO), page: query.page, total };
}

/** Returns a single vegetable DTO or throws 404. */
export async function getById(id: string): Promise<VegetableDTO> {
  const veg = await prisma.vegetable.findUnique({ where: { id } });
  if (!veg) throw notFound("Vegetable not found");
  return toVegetableDTO(veg);
}

/**
 * Creates a vegetable. When an image file is supplied it is streamed to
 * Cloudinary first and only the returned URL/publicId are stored.
 */
export async function create(
  input: CreateVegetableInput,
  file?: UploadedFile,
): Promise<VegetableDTO> {
  const data: Prisma.VegetableCreateInput = {
    name: input.name,
    pricePerKg: input.pricePerKg,
    category: input.category,
  };
  if (input.emoji !== undefined) data.emoji = input.emoji;
  if (input.stockKg !== undefined) data.stockKg = input.stockKg;
  if (input.freshness !== undefined) data.freshness = input.freshness;
  if (input.lowStockThreshold !== undefined) data.lowStockThreshold = input.lowStockThreshold;

  if (file) {
    const { url, publicId } = await uploadBuffer(file.buffer, "IMAGE", file.mimetype);
    data.imageUrl = url;
    data.imagePublicId = publicId;
  }

  const veg = await prisma.vegetable.create({ data });
  return toVegetableDTO(veg);
}

/**
 * Updates a vegetable. Only provided fields are changed; an optional new image
 * replaces the stored URL/publicId.
 */
export async function update(
  id: string,
  input: UpdateVegetableInput,
  file?: UploadedFile,
): Promise<VegetableDTO> {
  const existing = await prisma.vegetable.findUnique({ where: { id } });
  if (!existing) throw notFound("Vegetable not found");

  const data: Prisma.VegetableUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.emoji !== undefined) data.emoji = input.emoji;
  if (input.pricePerKg !== undefined) data.pricePerKg = input.pricePerKg;
  if (input.stockKg !== undefined) data.stockKg = input.stockKg;
  if (input.category !== undefined) data.category = input.category;
  if (input.freshness !== undefined) data.freshness = input.freshness;
  if (input.lowStockThreshold !== undefined) data.lowStockThreshold = input.lowStockThreshold;

  if (file) {
    const { url, publicId } = await uploadBuffer(file.buffer, "IMAGE", file.mimetype);
    data.imageUrl = url;
    data.imagePublicId = publicId;
  }

  const veg = await prisma.vegetable.update({ where: { id }, data });
  return toVegetableDTO(veg);
}

/** Deletes a vegetable. Throws 404 when it does not exist. */
export async function remove(id: string): Promise<void> {
  const existing = await prisma.vegetable.findUnique({ where: { id } });
  if (!existing) throw notFound("Vegetable not found");
  await prisma.vegetable.delete({ where: { id } });
}
