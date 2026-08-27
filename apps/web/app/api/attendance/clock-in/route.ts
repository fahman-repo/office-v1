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
  try { await requirePermission(user, "attendance", "create"); } catch (res) { return res as Response; }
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

  if (existing) {
    if (existing.clockIn && existing.clockOut) {
      return NextResponse.json(
        { error: "You've already completed today's attendance" },
        { status: 409 },
      );
    }
    if (existing.clockIn) {
      return NextResponse.json(
        { error: "Already clocked in" },
        { status: 409 },
      );
    }
    const [updated] = await db
      .update(schema.attendanceLogs)
      .set({ clockIn: now, source: "self", updatedAt: now })
      .where(eq(schema.attendanceLogs.id, existing.id))
      .returning();
    void recordAudit({
      entity: "attendance_log",
      entityId: updated.id,
      action: "update",
      oldValues: snapshot(existing as Record<string, unknown>),
      newValues: snapshot(updated as Record<string, unknown>),
    });
    return NextResponse.json(updated);
  }

  const [created] = await db
    .insert(schema.attendanceLogs)
    .values({
      employeeId: me.id,
      workDate: today,
      clockIn: now,
      source: "self",
    })
    .returning();
  void recordAudit({
    entity: "attendance_log",
    entityId: created.id,
    action: "create",
    oldValues: null,
    newValues: snapshot(created as Record<string, unknown>),
  });
  return NextResponse.json(created, { status: 201 });
}
