import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";

export const ADMIN_EMAILS = new Set(["admin@office.dev"]);

export function isAdmin(actor: CurrentUser | null): boolean {
  return !!actor && ADMIN_EMAILS.has(actor.email);
}

/**
 * Resolve the actor's HR status by looking up their role. Today
 * `getCurrentUser()` returns a stub with no employee/role link, so for
 * non-admin actors we treat them as non-HR. Once auth is wired in this
 * is where the actor's employee row + role is fetched.
 */
export async function getActorIsHr(actor: CurrentUser | null): Promise<boolean> {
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

type RequestLike = {
  employeeId: string;
  status: string;
  managerId?: string | null;
};

/**
 * Manager can act on a request iff the request is awaiting manager
 * decision AND the actor is the requester's direct manager.
 */
export function canManagerActOn(
  actor: CurrentUser | null,
  request: RequestLike,
  requesterManagerId: string | null,
): boolean {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (request.status !== "pending_manager") return false;
  return requesterManagerId === actor.id;
}

export async function canHrActOn(
  actor: CurrentUser | null,
  request: RequestLike,
): Promise<boolean> {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  if (request.status !== "pending_hr") return false;
  return getActorIsHr(actor);
}

export function isRequester(actor: CurrentUser | null, request: RequestLike): boolean {
  if (!actor) return false;
  if (isAdmin(actor)) return true;
  return request.employeeId === actor.id;
}
