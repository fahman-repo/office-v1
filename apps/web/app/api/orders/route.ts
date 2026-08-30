import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";
import { applyStockMovement } from "@/lib/inventory";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "orders", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const baseQuery = db
    .select({
      id: schema.orders.id,
      customerId: schema.orders.customerId,
      productId: schema.orders.productId,
      quantity: schema.orders.quantity,
      unitPrice: schema.orders.unitPrice,
      total: schema.orders.total,
      status: schema.orders.status,
      createdAt: schema.orders.createdAt,
      customerName: schema.customers.name,
      productName: schema.products.name,
    })
    .from(schema.orders)
    .leftJoin(schema.customers, eq(schema.orders.customerId, schema.customers.id))
    .leftJoin(schema.products, eq(schema.orders.productId, schema.products.id));

  const orders = status
    ? await baseQuery
        .where(
          eq(
            schema.orders.status,
            status as
              | "pending"
              | "processing"
              | "completed"
              | "refunded"
              | "cancelled",
          ),
        )
        .orderBy(desc(schema.orders.createdAt))
    : await baseQuery.orderBy(desc(schema.orders.createdAt));

  return NextResponse.json(orders);
}

const createSchema = z.object({
  customerId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  status: z
    .enum(["pending", "processing", "completed", "refunded", "cancelled"])
    .default("pending"),
});

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [product] = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.id, parsed.data.productId));
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const unitPrice = product.price;
  const total = unitPrice * parsed.data.quantity;

  try {
    const created = await db.transaction(async (tx) => {
      const result = await applyStockMovement(tx, {
        productId: parsed.data.productId,
        delta: -parsed.data.quantity,
        type: "sale",
        referenceType: "order",
        actorId: user.id,
        actorName: user.name,
      });
      if (!result.ok) return { conflict: result, row: null };

      const [row] = await tx
        .insert(schema.orders)
        .values({
          customerId: parsed.data.customerId,
          productId: parsed.data.productId,
          quantity: parsed.data.quantity,
          unitPrice,
          total,
          status: parsed.data.status,
        })
        .returning();
      return { conflict: null, row };
    });

    if (created.conflict || !created.row) {
      if (created.conflict?.reason === "not_found") {
        return NextResponse.json({ error: "Product not found" }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: `Insufficient stock: only ${created.conflict?.currentStock ?? 0} available, requested ${parsed.data.quantity}`,
        },
        { status: 409 },
      );
    }

    void recordAudit({
      entity: "order",
      entityId: created.row.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created.row),
    });

    return NextResponse.json(created.row, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Create failed" },
      { status: 409 },
    );
  }
}
