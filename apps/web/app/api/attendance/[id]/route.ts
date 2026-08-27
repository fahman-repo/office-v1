import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  clockIn: z.string().optional().nullable().transform((s) => (s ? new Date(s) : null)),
  clockOut: z.string().optional().nullable().transform((s) => (s ? new Date(s) : null)),
  notes: z.string().max(2000).optional().nullable(),
  source: z.enum(["self", "manager_correction"]).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "attendance", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(actor)) {
    return NextResponse.json(
      { error: "Only admins can correct attendance" },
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
    .from(schema.attendanceLogs)
    .where(eq(schema.attendanceLogs.id, id))
    .get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const nextClockIn = parsed.data.clockIn ?? existing.clockIn;
  const nextClockOut = parsed.data.clockOut ?? existing.clockOut;
  let workedMinutes = existing.workedMinutes;
  if (nextClockIn && nextClockOut) {
    workedMinutes = Math.max(
      0,
      Math.round((nextClockOut.getTime() - nextClockIn.getTime()) / 60000),
    );
  } else if (parsed.data.clockIn !== undefined || parsed.data.clockOut !== undefined) {
    workedMinutes = null;
  }

  const [updated] = await db
    .update(schema.attendanceLogs)
    .set({
      clockIn: nextClockIn,
      clockOut: nextClockOut,
      workedMinutes,
      notes: parsed.data.notes ?? existing.notes,
      source: parsed.data.source ?? "manager_correction",
      updatedAt: new Date(),
    })
    .where(eq(schema.attendanceLogs.id, id))
    .returning();

  void recordAudit({
    entity: "attendance_log",
    entityId: id,
    action: "update",
    oldValues: snapshot(existing as Record<string, unknown>),
    newValues: snapshot(updated as Record<string, unknown>),
  });
  return NextResponse.json(updated);
}
