import "server-only";
import { eq, and } from "drizzle-orm";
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
 * Returns true if the actor is HR-capable. Today that means admin; in the
 * real auth world we'd look up the actor's employee row's role and check
 * roles.is_hr.
 */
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

type ClaimLike = {
  employeeId: string;
  status: string;
};

/**
 * The actor can decide a claim at the manager stage iff the claim is
 * awaiting manager decision and the actor is the requester's direct manager
 * (or admin).
 */
export function canManagerDecideClaim(
  actor: CurrentUser | null,
  claim: ClaimLike,
  requesterManagerId: string | null,
): boolean {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (claim.status !== "pending_manager") return false;
  return requesterManagerId === actor.id;
}

/**
 * The actor can decide a claim at the HR stage iff the claim is awaiting
 * HR and the actor is HR-capable (or admin).
 */
export async function canHrDecideClaim(
  actor: CurrentUser | null,
  claim: ClaimLike,
): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (claim.status !== "pending_hr") return false;
  return isHrActor(actor);
}

/**
 * Only HR actors (or admin) can mark an approved claim as paid.
 */
export async function canPayClaim(
  actor: CurrentUser | null,
  claim: ClaimLike,
): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (claim.status !== "approved") return false;
  return isHrActor(actor);
}

export function isClaimRequester(
  actor: CurrentUser | null,
  claim: ClaimLike,
): boolean {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  return claim.employeeId === actor.id;
}
