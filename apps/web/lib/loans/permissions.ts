import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";

/**
 * While auth is stubbed (the only session user is the hard-coded admin),
 * ADMIN_EMAILS is the source of truth for "is this actor HR-capable?".
 * Real auth wiring should replace this with a check on the actor's
 * employee row joined to roles.is_hr.
 */
export const ADMIN_EMAILS = new Set(["admin@office.dev"]);

export function isAdmin(actor: CurrentUser | null): boolean {
  return !!actor && ADMIN_EMAILS.has(actor.email);
}

/**
 * Returns the employee id of the active HR approver.
 * Strategy: pick the first employee whose role has is_hr = true, ordered by
 * createdAt asc.
 */
export async function getHrApproverId(): Promise<string | null> {
  const rows = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.roles.isHr, true))
    .orderBy(schema.employees.createdAt)
    .limit(1);
  return rows[0]?.id ?? null;
}

/** Returns the direct manager of an employee, or null. */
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

type LoanLike = {
  employeeId: string;
  status: string;
};

/**
 * The actor can decide a loan at the manager stage iff it's awaiting manager
 * decision and the actor is the requester's direct manager (or admin).
 */
export function canManagerDecideLoan(
  actor: CurrentUser | null,
  loan: LoanLike,
  requesterManagerId: string | null,
): boolean {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (loan.status !== "pending_manager") return false;
  return requesterManagerId === actor.id;
}

/**
 * The actor can decide a loan at the HR stage iff it's awaiting HR and the
 * actor is HR-capable (or admin).
 */
export async function canHrDecideLoan(
  actor: CurrentUser | null,
  loan: LoanLike,
): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (loan.status !== "pending_hr") return false;
  return isHrActor(actor);
}

/** Only HR actors (or admin) can mark an approved loan's installment paid. */
export async function canMarkPaid(
  actor: CurrentUser | null,
  loan: LoanLike,
): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (loan.status !== "approved") return false;
  return isHrActor(actor);
}

/** Returns true if the actor is HR-capable (admin today, role check in real auth). */
export async function isHrActor(actor: CurrentUser | null): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  const row = await db
    .select({ isHr: schema.roles.isHr })
    .from(schema.employees)
    .innerJoin(schema.roles, eq(schema.roles.id, schema.employees.roleId))
    .where(eq(schema.employees.userId, actor.id))
    .get();
  return row?.isHr ?? false;
}