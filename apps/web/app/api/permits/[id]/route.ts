import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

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
      id: schema.permitRequests.id,
      employeeId: schema.permitRequests.employeeId,
      employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      employeeEmail: schema.employees.email,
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
    .where(eq(schema.permitRequests.id, id))
    .get();
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(row);
}
