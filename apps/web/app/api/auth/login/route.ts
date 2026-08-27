import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createSession } from "@/lib/session";
import { verifyAgainstDummy, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(256),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  let parsed;
  try {
    parsed = loginSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  const row = await db
    .select({
      id: schema.users.id,
      passwordHash: schema.users.passwordHash,
      role: schema.users.role,
      mustResetPassword: schema.users.mustResetPassword,
      failedLoginCount: schema.users.failedLoginCount,
      lockedUntil: schema.users.lockedUntil,
    })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .get();

  // Locked account — short-circuit without doing any work.
  if (row?.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
    const minutes = Math.ceil(
      (row.lockedUntil.getTime() - Date.now()) / 60_000,
    );
    return NextResponse.json(
      {
        error: `Account locked. Try again in ${minutes} minute${
          minutes === 1 ? "" : "s"
        }.`,
      },
      { status: 429 },
    );
  }

  // Always do a password-verify of some kind so timing doesn't leak whether
  // the user exists.
  const hashToCheck = row?.passwordHash ?? null;
  const valid = await (hashToCheck
    ? verifyPassword(hashToCheck, password)
    : verifyAgainstDummy(password));

  if (!row || !hashToCheck || !valid) {
    if (row) {
      const nextCount = (row.failedLoginCount ?? 0) + 1;
      const shouldLock = nextCount >= MAX_FAILED_ATTEMPTS;
      await db
        .update(schema.users)
        .set({
          failedLoginCount: shouldLock ? 0 : nextCount,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCK_DURATION_MS)
            : null,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, row.id));
    }
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 },
    );
  }

  // Success: reset counters, record last login, issue session.
  await db
    .update(schema.users)
    .set({
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, row.id));

  const employee = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .where(eq(schema.employees.userId, row.id))
    .get();

  await createSession({
    id: row.id,
    role: row.role as "admin" | "member" | "viewer",
    employeeId: employee?.id ?? null,
  });

  return NextResponse.json({
    ok: true,
    mustResetPassword: row.mustResetPassword,
  });
}
