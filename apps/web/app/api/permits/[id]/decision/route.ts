import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser, getCurrentEmployee } from "@/lib/session";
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
    .from(schema.permitRequests)
    .where(eq(schema.permitRequests.id, id))
    .get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const requester = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, existing.employeeId))
    .get();

  const now = new Date();
  let next: Partial<typeof schema.permitRequests.$inferInsert> = {};
  let allowed = false;

  if (existing.status === "pending_manager") {
    allowed = canManagerActOn(actor, existing, requester?.managerId ?? null);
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
        hrComment: null,
      };
    }
  } else if (existing.status === "pending_hr") {
    allowed = await canHrActOn(actor, existing);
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

  try {
    const [updated] = await db
      .update(schema.permitRequests)
      .set({ ...next, updatedAt: now })
      .where(
        and(
          eq(schema.permitRequests.id, id),
          eq(schema.permitRequests.status, existing.status),
        ),
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Request was already decided" },
        { status: 409 },
      );
    }

    void recordAudit({
      entity: "permit_request",
      entityId: id,
      action: "update",
      oldValues: snapshot(existing as Record<string, unknown>),
      newValues: snapshot(updated as Record<string, unknown>),
    });

    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 },
    );
  }
}
