import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function POST() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "attendance", "update"); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const me = await getCurrentEmployee(actor);
  if (!me) {
    return NextResponse.json(
      { error: "No employee profile linked to this account" },
      { status: 400 },
    );
  }

  const today = startOfToday();
  const now = new Date();

  const existing = await db
    .select()
    .from(schema.attendanceLogs)
    .where(
      and(
        eq(schema.attendanceLogs.employeeId, me.id),
        eq(schema.attendanceLogs.workDate, today),
      ),
    )
    .get();

  if (!existing) {
    return NextResponse.json(
      { error: "You need to clock in first" },
      { status: 400 },
    );
  }
  if (existing.clockOut) {
    return NextResponse.json(
      { error: "Already clocked out" },
      { status: 409 },
    );
  }
  if (!existing.clockIn) {
    return NextResponse.json(
      { error: "No clock-in recorded for today; ask your manager to add one" },
      { status: 400 },
    );
  }

  const workedMinutes = Math.max(
    0,
    Math.round((now.getTime() - existing.clockIn.getTime()) / 60000),
  );

  const [updated] = await db
    .update(schema.attendanceLogs)
    .set({ clockOut: now, workedMinutes, updatedAt: now })
    .where(eq(schema.attendanceLogs.id, existing.id))
    .returning();
  void recordAudit({
    entity: "attendance_log",
    entityId: existing.id,
    action: "update",
    oldValues: snapshot(existing as Record<string, unknown>),
    newValues: snapshot(updated as Record<string, unknown>),
  });
  return NextResponse.json(updated);
}
