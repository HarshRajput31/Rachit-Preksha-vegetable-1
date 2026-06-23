import {
  Prisma,
  type POSItem,
  type POSSale,
  type Vegetable,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { badRequest, notFound } from "../../utils/errors.js";
import type { InvoiceData } from "../../services/invoice-service.js";
import type { CreateSaleInput, ListSalesQuery } from "./pos.schemas.js";

/**
 * Point-of-Sale service.
 *
 * Records walk-in sales, decrements stock atomically, and exposes sale lookup
 * for listing, detail, and invoice generation. Each sale runs inside a Prisma
 * `$transaction`: every line's stock is checked and decremented, the total is
 * accumulated from `quantityKg * unitPrice`, and a unique `invoiceNo` is
 * assigned. If any line exceeds available stock the whole sale rolls back with
 * HTTP 400 so stock is never partially reduced (Requirements 9.1, 9.3, 9.4).
 */

export interface POSItemDTO {
  id: string;
  vegetableId: string;
  vegetableName?: string;
  quantityKg: number;
  unitPrice: number;
  lineTotal: number;
}

export interface POSSaleDTO {
  id: string;
  operatorId: string;
  invoiceNo: string;
  total: number;
  items: POSItemDTO[];
  createdAt: Date;
}

type POSItemWithVeg = POSItem & { vegetable?: Vegetable | null };
type FullSale = POSSale & { items?: POSItemWithVeg[] };

function toPOSItemDTO(item: POSItemWithVeg): POSItemDTO {
  const quantityKg = item.quantityKg.toNumber();
  const unitPrice = item.unitPrice.toNumber();
  return {
    id: item.id,
    vegetableId: item.vegetableId,
    vegetableName: item.vegetable?.name,
    quantityKg,
    unitPrice,
    lineTotal: item.quantityKg.times(item.unitPrice).toNumber(),
  };
}

function toPOSSaleDTO(sale: FullSale): POSSaleDTO {
  return {
    id: sale.id,
    operatorId: sale.operatorId,
    invoiceNo: sale.invoiceNo,
    total: sale.total.toNumber(),
    items: (sale.items ?? []).map(toPOSItemDTO),
    createdAt: sale.createdAt,
  };
}

const FULL_INCLUDE = {
  items: { include: { vegetable: true } },
} satisfies Prisma.POSSaleInclude;

/** Generates a unique invoice number of the form `INV-<timestamp>-<rand>`. */
function generateInvoiceNo(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `INV-${Date.now()}-${rand}`;
}

/**
 * Creates a POS sale atomically: per-line stock check (400 + full rollback on
 * over-stock), stock decrement, total computation, and unique invoice number.
 */
export async function createSale(
  operatorId: string,
  input: CreateSaleInput,
): Promise<POSSaleDTO> {
  const sale = await prisma.$transaction(async (tx) => {
    let total = new Prisma.Decimal(0);
    const itemData: Prisma.POSItemCreateWithoutPosSaleInput[] = [];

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

    return tx.pOSSale.create({
      data: {
        operatorId,
        total,
        invoiceNo: generateInvoiceNo(),
        items: { create: itemData },
      },
      include: FULL_INCLUDE,
    });
  });

  return toPOSSaleDTO(sale);
}

/**
 * Lists sales, newest first, optionally constrained to an inclusive
 * `from`/`to` `createdAt` date range.
 */
export async function list(query: ListSalesQuery): Promise<POSSaleDTO[]> {
  const where: Prisma.POSSaleWhereInput = {};
  if (query.from || query.to) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (query.from) createdAt.gte = query.from;
    if (query.to) createdAt.lte = query.to;
    where.createdAt = createdAt;
  }

  const sales = await prisma.pOSSale.findMany({
    where,
    include: FULL_INCLUDE,
    orderBy: { createdAt: "desc" },
  });
  return sales.map(toPOSSaleDTO);
}

/** Returns a single sale with its items and vegetables, or throws 404. */
export async function getById(id: string): Promise<POSSaleDTO> {
  const sale = await prisma.pOSSale.findUnique({ where: { id }, include: FULL_INCLUDE });
  if (!sale) throw notFound("Sale not found");
  return toPOSSaleDTO(sale);
}

/** Builds the invoice payload for a sale (used by the invoice endpoint). */
export async function getInvoiceData(id: string): Promise<InvoiceData> {
  const sale = await getById(id);
  return {
    invoiceNo: sale.invoiceNo,
    date: sale.createdAt,
    total: sale.total,
    items: sale.items.map((item) => ({
      name: item.vegetableName ?? item.vegetableId,
      quantityKg: item.quantityKg,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
  };
}
