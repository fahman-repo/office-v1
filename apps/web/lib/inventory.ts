import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { StockMovementType } from "@office/db/schema";

export type ApplyStockMovementInput = {
  productId: string;
  delta: number;
  type: StockMovementType;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  actorId: string;
  actorName: string;
};

export type ApplyStockMovementResult =
  | { ok: true; newStock: number }
  | { ok: false; reason: "not_found" | "insufficient_stock"; currentStock: number };

/**
 * Inserts a stock-movement row and updates `products.stock` atomically.
 * Must be called inside a transaction — pass the `tx` handle.
 * Synchronous because the underlying driver (better-sqlite3) is sync and
 * Drizzle's `better-sqlite3` transaction cannot accept a callback that
 * returns a Promise.
 */
export function applyStockMovement(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  input: ApplyStockMovementInput,
): ApplyStockMovementResult {
  const product = tx
    .select({ id: schema.products.id, stock: schema.products.stock })
    .from(schema.products)
    .where(eq(schema.products.id, input.productId))
    .get();

  if (!product) return { ok: false, reason: "not_found", currentStock: 0 };

  const newStock = product.stock + input.delta;
  if (newStock < 0) {
    return { ok: false, reason: "insufficient_stock", currentStock: product.stock };
  }

  tx
    .update(schema.products)
    .set({ stock: sql`${schema.products.stock} + ${input.delta}` })
    .where(eq(schema.products.id, input.productId))
    .run();

  tx.insert(schema.productStockMovements).values({
    productId: input.productId,
    delta: input.delta,
    type: input.type,
    referenceType: input.referenceType ?? null,
    referenceId: input.referenceId ?? null,
    notes: input.notes ?? null,
    actorId: input.actorId,
    actorName: input.actorName,
  }).run();

  return { ok: true, newStock };
}

/**
 * Restores stock for an order (cancel/refund/delete): delta = +quantity.
 * Convenience wrapper around applyStockMovement.
 */
export function restoreStockForOrder(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  opts: {
    productId: string;
    quantity: number;
    type: Extract<StockMovementType, "return" | "cancel">;
    orderId: string;
    actorId: string;
    actorName: string;
  },
) {
  return applyStockMovement(tx, {
    productId: opts.productId,
    delta: opts.quantity,
    type: opts.type,
    referenceType: "order",
    referenceId: opts.orderId,
    actorId: opts.actorId,
    actorName: opts.actorName,
  });
}

/**
 * Products with low-stock flag for the inventory page.
 */
export async function getStockSummary() {
  const rows = await db
    .select({
      id: schema.products.id,
      name: schema.products.name,
      sku: schema.products.sku,
      category: schema.products.category,
      stock: schema.products.stock,
      minStock: schema.products.minStock,
      status: schema.products.status,
      price: schema.products.price,
    })
    .from(schema.products)
    .orderBy(schema.products.name);

  return rows.map((row) => ({
    ...row,
    isLowStock: row.stock <= row.minStock,
  }));
}
