import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser, getCurrentEmployee } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  permitDate: z.string().min(1).transform((s) => new Date(s)),
  type: z.enum(["late_in", "early_out", "sick", "personal", "other"]),
  reason: z.string().optional().nullable(),
  startMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
  endMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");
  const status = searchParams.get("status");
  const scope = searchParams.get("scope") ?? "all";

  const actor = await getCurrentUser();
  const me = await getCurrentEmployee(actor);
  const conditions = [];

  if (employeeId) {
    conditions.push(eq(schema.permitRequests.employeeId, employeeId));
  } else if (scope === "self" && me) {
    conditions.push(eq(schema.permitRequests.employeeId, me.id));
  } else if (scope === "manager" && me) {
    const reports = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.managerId, me.id));
    if (reports.length === 0) return NextResponse.json([]);
    conditions.push(
      inArray(
        schema.permitRequests.employeeId,
        reports.map((r) => r.id),
      ),
    );
  }

  if (status) {
    conditions.push(
      eq(
        schema.permitRequests.status,
        status as schema.LeaveRequestStatus,
      ),
    );
  }

  const rows = await db
    .select({
      id: schema.permitRequests.id,
      employeeId: schema.permitRequests.employeeId,
      employeeName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      permitDate: schema.permitRequests.permitDate,
      type: schema.permitRequests.type,
      reason: schema.permitRequests.reason,
      startMinutes: schema.permitRequests.startMinutes,
      endMinutes: schema.permitRequests.endMinutes,
      status: schema.permitRequests.status,
      managerDecisionBy: schema.permitRequests.managerDecisionBy,
      managerDecisionAt: schema.permitRequests.managerDecisionAt,
      managerComment: schema.permitRequests.managerComment,
      hrDecisionBy: schema.permitRequests.hrDecisionBy,
      hrDecisionAt: schema.permitRequests.hrDecisionAt,
      hrComment: schema.permitRequests.hrComment,
      createdAt: schema.permitRequests.createdAt,
      updatedAt: schema.permitRequests.updatedAt,
    })
    .from(schema.permitRequests)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.permitRequests.employeeId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(schema.permitRequests.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "create"); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const me = await getCurrentEmployee(actor);

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.startMinutes == null && parsed.data.endMinutes != null) {
    return NextResponse.json(
      { error: "startMinutes is required when endMinutes is set" },
      { status: 400 },
    );
  }
  if (parsed.data.startMinutes != null && parsed.data.endMinutes != null
      && parsed.data.endMinutes <= parsed.data.startMinutes) {
    return NextResponse.json(
      { error: "endMinutes must be after startMinutes" },
      { status: 400 },
    );
  }

  const employeeId = isAdmin(actor) ? me?.id ?? null : me?.id ?? null;
  if (!employeeId) {
    return NextResponse.json(
      { error: "No employee profile linked to this account" },
      { status: 400 },
    );
  }

  try {
    const [created] = await db
      .insert(schema.permitRequests)
      .values({
        employeeId,
        permitDate: parsed.data.permitDate,
        type: parsed.data.type,
        reason: parsed.data.reason ?? null,
        startMinutes: parsed.data.startMinutes ?? null,
        endMinutes: parsed.data.endMinutes ?? null,
        status: "pending_manager",
      })
      .returning();
    void recordAudit({
      entity: "permit_request",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created as Record<string, unknown>),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 500 },
    );
  }
}
