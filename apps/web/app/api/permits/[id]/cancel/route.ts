import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const me = await getCurrentEmployee(actor);

  const existing = await db
    .select()
    .from(schema.permitRequests)
    .where(eq(schema.permitRequests.id, id))
    .get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const isRequester = me?.id === existing.employeeId;
  if (!isRequester && !isAdmin(actor)) {
    return NextResponse.json(
      { error: "Only the requester can cancel" },
      { status: 403 },
    );
  }
  if (existing.status !== "pending_manager") {
    return NextResponse.json(
      { error: "Cannot cancel a request past the manager stage" },
      { status: 400 },
    );
  }

  const [updated] = await db
    .update(schema.permitRequests)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(
      and(
        eq(schema.permitRequests.id, id),
        eq(schema.permitRequests.status, "pending_manager"),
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
}
