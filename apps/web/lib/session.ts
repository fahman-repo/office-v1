import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export type Role = "admin" | "member" | "viewer";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeId: string | null;
  permissionRoleId: string | null;
  mustResetPassword: boolean;
};

const SESSION_COOKIE = "office_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 1 week

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is not set");
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

type SessionPayload = {
  userId: string;
  role: Role;
  employeeId: string | null;
  iat: number;
};

function createToken(payload: SessionPayload): string {
  const json = JSON.stringify(payload);
  const encoded = Buffer.from(json, "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

function verifyToken(token: string): SessionPayload | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.role !== "string" ||
      !["admin", "member", "viewer"].includes(parsed.role)
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      role: parsed.role as Role,
      employeeId:
        typeof parsed.employeeId === "string" ? parsed.employeeId : null,
      iat: typeof parsed.iat === "number" ? parsed.iat : 0,
    };
  } catch {
    return null;
  }
}

/**
 * Returns the current user from the session cookie, or null if
 * unauthenticated. The token is verified first; on a valid signature we
 * still re-read the user row from the DB so role and employeeId stay in
 * sync with the source of truth (avoids stale-role sessions after admin
 * demotions, employee reassignments, etc.).
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const row = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      mustResetPassword: schema.users.mustResetPassword,
      permissionRoleId: schema.users.permissionRoleId,
      employeeId: schema.employees.id,
    })
    .from(schema.users)
    .leftJoin(
      schema.employees,
      eq(schema.employees.userId, schema.users.id),
    )
    .where(eq(schema.users.id, payload.userId))
    .get();

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as Role,
    employeeId: row.employeeId ?? null,
    permissionRoleId: row.permissionRoleId ?? null,
    mustResetPassword: row.mustResetPassword,
  };
}

/** Creates the session cookie for the given user. */
export async function createSession(user: {
  id: string;
  role: Role;
  employeeId: string | null;
}): Promise<void> {
  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    createToken({
      userId: user.id,
      role: user.role,
      employeeId: user.employeeId,
      iat: Math.floor(Date.now() / 1000),
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    },
  );
}

/** Clears the session cookie. */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Throws a 401 Response if there is no current user, otherwise returns
 * the user. Intended to be called at the top of API route handlers.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Response(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } },
    );
  }
  return user;
}

/** Throws a 403 Response if the user does not have one of the allowed roles. */
export function requireRole(
  user: CurrentUser,
  ...allowed: Role[]
): asserts user is CurrentUser {
  if (!allowed.includes(user.role)) {
    throw new Response(
      JSON.stringify({ error: "Forbidden" }),
      { status: 403, headers: { "Content-Type": "application/json" } },
    );
  }
}

/**
 * Look up the employee row that corresponds to the current user.
 * Returns null when the account has no linked employee profile.
 */
export async function getCurrentEmployee(actor: CurrentUser | null) {
  if (!actor) return null;
  return db
    .select()
    .from(schema.employees)
    .where(eq(schema.employees.userId, actor.id))
    .get();
}
