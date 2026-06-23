import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../../utils/errors.js";
import { generateInvoicePdf } from "../../services/invoice-service.js";
import * as posService from "./pos.service.js";

/**
 * POS controllers (admin only).
 *
 *  - `createSale` records a walk-in sale; the generated id is exposed via
 *    `res.locals.entityId` so the audit middleware logs the new sale.
 *  - `list` / `getById` read recorded sales.
 *  - `invoice` streams an `application/pdf` invoice built by the invoice
 *    service directly to the response.
 */

export async function createSale(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const sale = await posService.createSale(req.user.id, req.body);
    res.locals.entityId = sale.id;
    res.status(201).json({ sale, invoiceNo: sale.invoiceNo });
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sales = await posService.list(req.query as never);
    res.status(200).json({ sales });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sale = await posService.getById(req.params.id);
    res.status(200).json({ sale });
  } catch (err) {
    next(err);
  }
}

export async function invoice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await posService.getInvoiceData(req.params.id);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${data.invoiceNo}.pdf"`,
    );
    const doc = generateInvoicePdf(data);
    doc.pipe(res);
  } catch (err) {
    next(err);
  }
}
