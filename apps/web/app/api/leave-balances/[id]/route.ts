import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  quotaDays: z.number().nonnegative().optional(),
  usedDays: z.number().nonnegative().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  const { id } = await params;
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(actor)) {
    return NextResponse.json(
      { error: "Only admins can adjust leave balances" },
      { status: 403 },
    );
  }
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const existing = await db
    .select()
    .from(schema.leaveBalances)
    .where(eq(schema.leaveBalances.id, id))
    .get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [updated] = await db
    .update(schema.leaveBalances)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(schema.leaveBalances.id, id))
    .returning();

  void recordAudit({
    entity: "leave_balance",
    entityId: id,
    action: "update",
    oldValues: snapshot(existing as Record<string, unknown>),
    newValues: snapshot(updated as Record<string, unknown>),
  });

  return NextResponse.json(updated);
}
