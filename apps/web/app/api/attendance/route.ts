import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "attendance", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const conditions = [];
  if (employeeId) conditions.push(eq(schema.attendanceLogs.employeeId, employeeId));
  if (from) conditions.push(gte(schema.attendanceLogs.workDate, new Date(from)));
  if (to) conditions.push(lte(schema.attendanceLogs.workDate, new Date(to)));
  const rows = await db
    .select({
      id: schema.attendanceLogs.id,
      employeeId: schema.attendanceLogs.employeeId,
      employeeName: schema.employees.firstName,
      employeeLastName: schema.employees.lastName,
      workDate: schema.attendanceLogs.workDate,
      clockIn: schema.attendanceLogs.clockIn,
      clockOut: schema.attendanceLogs.clockOut,
      workedMinutes: schema.attendanceLogs.workedMinutes,
      source: schema.attendanceLogs.source,
      notes: schema.attendanceLogs.notes,
      createdAt: schema.attendanceLogs.createdAt,
      updatedAt: schema.attendanceLogs.updatedAt,
    })
    .from(schema.attendanceLogs)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.attendanceLogs.employeeId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(schema.attendanceLogs.workDate));
  return NextResponse.json(rows);
}
