import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";
import { countWorkingDays } from "@/lib/time-off/derive-day-status";

export const dynamic = "force-dynamic";

const createSchema = z
  .object({
    leaveType: z.enum(["annual", "unpaid", "sick"]),
    startDate: z.string().min(1).transform((s) => new Date(s)),
    endDate: z.string().min(1).transform((s) => new Date(s)),
    reason: z.string().optional().nullable(),
  })
  .refine((v) => v.endDate.getTime() >= v.startDate.getTime(), {
    message: "endDate must be on or after startDate",
    path: ["endDate"],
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
    conditions.push(eq(schema.leaveRequests.employeeId, employeeId));
  } else if (scope === "self" && me) {
    conditions.push(eq(schema.leaveRequests.employeeId, me.id));
  } else if (scope === "manager" && me) {
    const reports = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.managerId, me.id));
    if (reports.length === 0) return NextResponse.json([]);
    conditions.push(
      inArray(
        schema.leaveRequests.employeeId,
        reports.map((r) => r.id),
      ),
    );
  }

  if (status) {
    conditions.push(
      eq(
        schema.leaveRequests.status,
        status as schema.LeaveRequestStatus,
      ),
    );
  }

  const rows = await db
    .select({
      id: schema.leaveRequests.id,
      employeeId: schema.leaveRequests.employeeId,
      employeeName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      leaveType: schema.leaveRequests.leaveType,
      startDate: schema.leaveRequests.startDate,
      endDate: schema.leaveRequests.endDate,
      days: schema.leaveRequests.days,
      reason: schema.leaveRequests.reason,
      status: schema.leaveRequests.status,
      managerDecisionBy: schema.leaveRequests.managerDecisionBy,
      managerDecisionAt: schema.leaveRequests.managerDecisionAt,
      managerComment: schema.leaveRequests.managerComment,
      hrDecisionBy: schema.leaveRequests.hrDecisionBy,
      hrDecisionAt: schema.leaveRequests.hrDecisionAt,
      hrComment: schema.leaveRequests.hrComment,
      createdAt: schema.leaveRequests.createdAt,
      updatedAt: schema.leaveRequests.updatedAt,
    })
    .from(schema.leaveRequests)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.leaveRequests.employeeId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(schema.leaveRequests.createdAt));

  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  const me = await getCurrentEmployee(actor);
  if (!me) {
    return NextResponse.json(
      { error: "No employee profile linked to this account" },
      { status: 400 },
    );
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const days = countWorkingDays(parsed.data.startDate, parsed.data.endDate);
  if (days === 0) {
    return NextResponse.json(
      { error: "Range contains no working days" },
      { status: 400 },
    );
  }

  const year = parsed.data.startDate.getFullYear();
  const balance = await db
    .select()
    .from(schema.leaveBalances)
    .where(
      and(
        eq(schema.leaveBalances.employeeId, me.id),
        eq(schema.leaveBalances.year, year),
        eq(schema.leaveBalances.leaveType, parsed.data.leaveType),
      ),
    )
    .get();

  if (!balance) {
    return NextResponse.json(
      { error: `No ${parsed.data.leaveType} leave balance configured for ${year}` },
      { status: 400 },
    );
  }
  if (balance.quotaDays - balance.usedDays < days) {
    return NextResponse.json(
      { error: "Insufficient leave balance", balance },
      { status: 400 },
    );
  }

  try {
    const [created] = await db
      .insert(schema.leaveRequests)
      .values({
        employeeId: me.id,
        leaveType: parsed.data.leaveType,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        days,
        reason: parsed.data.reason ?? null,
        status: "pending_manager",
      })
      .returning();
    void recordAudit({
      entity: "leave_request",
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
