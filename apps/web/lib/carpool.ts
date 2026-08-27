import "server-only";
import { db, schema } from "@/lib/db";
import { eq, and, asc } from "drizzle-orm";

/**
 * Returns the employee id of the active Ops / General Affairs approver.
 *
 * Strategy: pick the first employee whose role has is_ops = true, ordered by
 * createdAt asc. For multi-Ops round-robin later, swap in a real scheduler.
 */
export async function getOpsApproverId(): Promise<string | null> {
  const rows = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.roles.isOps, true))
    .orderBy(asc(schema.employees.createdAt))
    .limit(1);
  return rows[0]?.id ?? null;
}

/**
 * Returns true if the given employee is an active Ops approver (i.e. their
 * role has is_ops = true).
 */
export async function isOpsApprover(employeeId: string): Promise<boolean> {
  const rows = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(
      and(
        eq(schema.employees.id, employeeId),
        eq(schema.roles.isOps, true),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export type CarOption = {
  id: string;
  plateNumber: string;
  name: string;
  capacity: number;
  status: string;
};

export async function getAvailableCars(): Promise<CarOption[]> {
  return db
    .select({
      id: schema.cars.id,
      plateNumber: schema.cars.plateNumber,
      name: schema.cars.name,
      capacity: schema.cars.capacity,
      status: schema.cars.status,
    })
    .from(schema.cars)
    .where(eq(schema.cars.status, "available"))
    .orderBy(asc(schema.cars.plateNumber));
}

export type DriverOption = {
  id: string;
  name: string;
  email: string;
};

export async function getAvailableDrivers(): Promise<DriverOption[]> {
  const rows = await db
    .select({
      id: schema.employees.id,
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      email: schema.employees.email,
      isDriver: schema.employees.isDriver,
      status: schema.employees.status,
    })
    .from(schema.employees)
    .where(
      and(
        eq(schema.employees.isDriver, true),
        eq(schema.employees.status, "active"),
      ),
    )
    .orderBy(asc(schema.employees.firstName));
  return rows.map((r) => ({
    id: r.id,
    name: `${r.firstName} ${r.lastName}`,
    email: r.email,
  }));
}
