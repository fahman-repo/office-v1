import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const row = await db
    .select({
      id: schema.leaveRequests.id,
      employeeId: schema.leaveRequests.employeeId,
      employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      employeeEmail: schema.employees.email,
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
    .where(eq(schema.leaveRequests.id, id))
    .get();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(row);
}
