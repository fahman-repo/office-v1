import "server-only";
import { db, schema } from "@/lib/db";
import { eq, and, asc } from "drizzle-orm";

/**
 * Returns the employee id of the active HR approver.
 *
 * Strategy: pick the first employee whose role has is_hr = true, ordered by
 * createdAt asc. For multi-HR round-robin later, swap in a real scheduler.
 */
export async function getHrApproverId(): Promise<string | null> {
  const rows = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.roles.isHr, true))
    .orderBy(asc(schema.employees.createdAt))
    .limit(1);
  return rows[0]?.id ?? null;
}

/**
 * Returns the direct manager of an employee, or null if the employee has no
 * manager. The manager is the first approver in the two-step flow.
 */
export async function getManagerApproverId(
  employeeId: string,
): Promise<string | null> {
  const rows = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, employeeId))
    .limit(1);
  return rows[0]?.managerId ?? null;
}

/**
 * Returns true if the given employee is the active HR approver (i.e. their
 * role has is_hr = true).
 */
export async function isHrApprover(employeeId: string): Promise<boolean> {
  const rows = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(and(eq(schema.employees.id, employeeId), eq(schema.roles.isHr, true)))
    .limit(1);
  return rows.length > 0;
}
