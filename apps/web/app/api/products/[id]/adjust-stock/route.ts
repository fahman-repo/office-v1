import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole } from "@/lib/api-guard";
import { applyStockMovement } from "@/lib/inventory";
import { STOCK_MOVEMENT_TYPES } from "@office/db/schema";

export const dynamic = "force-dynamic";

const adjustSchema = z.object({
  delta: z
    .number()
    .int()
    .refine((v) => v !== 0, { message: "delta must be a non-zero integer" }),
  type: z.enum(STOCK_MOVEMENT_TYPES),
  notes: z.string().optional().nullable(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }

  const { id } = await params;
  const body = await request.json();
  const parsed = adjustSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [before] = await db
    .select()
    .from(schema.products)
    .where(eq(schema.products.id, id));
  if (!before) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const result = db.transaction((tx) =>
      applyStockMovement(tx, {
        productId: id,
        delta: parsed.data.delta,
        type: parsed.data.type,
        notes: parsed.data.notes ?? null,
        actorId: user.id,
        actorName: user.name,
      }),
    );

    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: `Insufficient stock: current stock is ${result.currentStock}, cannot apply delta ${parsed.data.delta}`,
        },
        { status: 409 },
      );
    }

    const [after] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.id, id));

    void recordAudit({
      entity: "product",
      entityId: id,
      action: "update",
      oldValues: snapshot(before),
      newValues: snapshot(after),
    });

    return NextResponse.json(after);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Adjustment failed" },
      { status: 409 },
    );
  }
}
