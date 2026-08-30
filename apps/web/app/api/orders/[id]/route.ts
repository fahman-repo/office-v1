import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { applyStockMovement } from "@/lib/inventory";

export const dynamic = "force-dynamic";

const STOCK_RESTORING_STATUSES = ["cancelled", "refunded"] as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "orders", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id));
  if (!order) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(order);
}

const updateSchema = z.object({
  quantity: z.number().int().positive().optional(),
  status: z
    .enum(["pending", "processing", "completed", "refunded", "cancelled"])
    .optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [before] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.quantity !== undefined) {
    updates.quantity = parsed.data.quantity;
    updates.total = before.unitPrice * parsed.data.quantity;
  }
  if (parsed.data.status !== undefined) {
    updates.status = parsed.data.status;
  }

  // Stock impact:
  //  - quantity change: delta = oldQty - newQty (restore if reduced, deduct if increased)
  //  - transition to cancelled/refunded: restore full quantity (only once —
  //    guarded by optimistic status check inside the transaction)
  const qtyDelta =
    parsed.data.quantity !== undefined
      ? before.quantity - parsed.data.quantity
      : 0;
  const statusRestoresStock =
    parsed.data.status !== undefined &&
    parsed.data.status !== before.status &&
    (STOCK_RESTORING_STATUSES as readonly string[]).includes(parsed.data.status);
  const wasAlreadyRestored = (STOCK_RESTORING_STATUSES as readonly string[]).includes(
    before.status,
  );
  const restoreDelta = statusRestoresStock && !wasAlreadyRestored ? before.quantity : 0;

  try {
    const result = await db.transaction(async (tx) => {
      // Optimistic status check: only update if status hasn't changed since read.
      const [row] = await tx
        .update(schema.orders)
        .set(updates)
        .where(
          parsed.data.status !== undefined
            ? and(eq(schema.orders.id, id), eq(schema.orders.status, before.status))
            : eq(schema.orders.id, id),
        )
        .returning();
      if (!row) return { conflict: true as const, row: null };

      const movementType = statusRestoresStock
        ? parsed.data.status === "refunded"
          ? ("return" as const)
          : ("cancel" as const)
        : ("sale" as const);

      const totalDelta = qtyDelta + restoreDelta;
      if (totalDelta !== 0) {
        const stockResult = await applyStockMovement(tx, {
          productId: row.productId,
          delta: totalDelta,
          type: movementType,
          referenceType: "order",
          referenceId: row.id,
          notes:
            qtyDelta !== 0 && restoreDelta !== 0
              ? "Quantity change + status restore"
              : qtyDelta !== 0
                ? "Quantity change"
                : "Status restore",
          actorId: user.id,
          actorName: user.name,
        });
        if (!stockResult.ok) return { conflict: true as const, row: null };
      }

      return { conflict: false as const, row };
    });

    if (result.conflict || !result.row) {
      return NextResponse.json(
        { error: "Order was already updated or insufficient stock" },
        { status: 409 },
      );
    }

    void recordAudit({
      entity: "order",
      entityId: id,
      action: "update",
      oldValues: snapshot(before),
      newValues: snapshot(result.row),
    });
    return NextResponse.json(result.row);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 409 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const { id } = await params;

  try {
    const result = await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(schema.orders)
        .where(eq(schema.orders.id, id))
        .returning();
      if (!deleted) return { notFound: true as const, deleted: null };

      // Restore stock unless the order already released it (cancelled/refunded).
      if (!(STOCK_RESTORING_STATUSES as readonly string[]).includes(deleted.status)) {
        const stockResult = await applyStockMovement(tx, {
          productId: deleted.productId,
          delta: deleted.quantity,
          type: "cancel",
          referenceType: "order",
          referenceId: deleted.id,
          notes: "Order deleted",
          actorId: user.id,
          actorName: user.name,
        });
        if (!stockResult.ok) return { notFound: true as const, deleted: null };
      }

      return { notFound: false as const, deleted };
    });

    if (result.notFound || !result.deleted) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    void recordAudit({
      entity: "order",
      entityId: id,
      action: "delete",
      oldValues: snapshot(result.deleted),
      newValues: null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 409 },
    );
  }
}
