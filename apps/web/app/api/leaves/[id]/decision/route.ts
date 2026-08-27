import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { canHrActOn, canManagerActOn } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  comment: z.string().max(2000).optional().nullable(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const me = await getCurrentEmployee(actor);

  const body = await request.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await db
    .select()
    .from(schema.leaveRequests)
    .where(eq(schema.leaveRequests.id, id))
    .get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const requester = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, existing.employeeId))
    .get();

  const now = new Date();
  let next: Partial<typeof schema.leaveRequests.$inferInsert> = {};

  if (existing.status === "pending_manager") {
    const allowed = canManagerActOn(actor, existing, requester?.managerId ?? null);
    if (!allowed) {
      return NextResponse.json(
        { error: "Only the direct manager can decide at this stage" },
        { status: 403 },
      );
    }
    if (parsed.data.decision === "approve") {
      next = {
        status: "pending_hr",
        managerDecisionBy: me?.id ?? null,
        managerDecisionAt: now,
        managerComment: parsed.data.comment ?? null,
      };
    } else {
      next = {
        status: "rejected",
        managerDecisionBy: me?.id ?? null,
        managerDecisionAt: now,
        managerComment: parsed.data.comment ?? null,
      };
    }
  } else if (existing.status === "pending_hr") {
    const allowed = await canHrActOn(actor, existing);
    if (!allowed) {
      return NextResponse.json(
        { error: "Only HR can decide at this stage" },
        { status: 403 },
      );
    }
    next = {
      status: parsed.data.decision === "approve" ? "approved" : "rejected",
      hrDecisionBy: me?.id ?? null,
      hrDecisionAt: now,
      hrComment: parsed.data.comment ?? null,
    };
  } else {
    return NextResponse.json(
      { error: `Cannot decide on a request in status ${existing.status}` },
      { status: 400 },
    );
  }

  const willBeFinalApproved =
    existing.status === "pending_hr" && parsed.data.decision === "approve";

  try {
    const result = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(schema.leaveRequests)
        .set({ ...next, updatedAt: now })
        .where(
          and(
            eq(schema.leaveRequests.id, id),
            eq(schema.leaveRequests.status, existing.status),
          ),
        )
        .returning();
      if (!updated) return { conflict: true as const };

      if (willBeFinalApproved) {
        const year = updated.startDate.getFullYear();
        const bal = await tx
          .select()
          .from(schema.leaveBalances)
          .where(
            and(
              eq(schema.leaveBalances.employeeId, updated.employeeId),
              eq(schema.leaveBalances.year, year),
              eq(schema.leaveBalances.leaveType, updated.leaveType),
            ),
          )
          .get();
        if (bal) {
          await tx
            .update(schema.leaveBalances)
            .set({ usedDays: sql`${schema.leaveBalances.usedDays} + ${updated.days}` })
            .where(eq(schema.leaveBalances.id, bal.id));
        }
      }

      return { conflict: false as const, updated };
    });

    if (result.conflict) {
      return NextResponse.json(
        { error: "Request was already decided" },
        { status: 409 },
      );
    }

    void recordAudit({
      entity: "leave_request",
      entityId: id,
      action: "update",
      oldValues: snapshot(existing as Record<string, unknown>),
      newValues: snapshot(result.updated as Record<string, unknown>),
    });

    return NextResponse.json(result.updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 },
    );
  }
}
