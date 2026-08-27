import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createSession } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const resetSchema = z.object({
  token: z.string().min(20).max(512),
  newPassword: z.string().min(8).max(256),
});

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

export async function POST(request: Request) {
  let parsed;
  try {
    parsed = resetSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Token and a password of at least 8 characters are required" },
      { status: 400 },
    );
  }

  const tokenHash = hashToken(parsed.data.token);

  const resetRow = await db
    .select()
    .from(schema.passwordResets)
    .where(
      and(
        eq(schema.passwordResets.tokenHash, tokenHash),
        isNull(schema.passwordResets.usedAt),
        gt(schema.passwordResets.expiresAt, new Date()),
      ),
    )
    .get();

  if (!resetRow) {
    return NextResponse.json(
      { error: "Invalid or expired token" },
      { status: 400 },
    );
  }

  const user = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(eq(schema.users.id, resetRow.userId))
    .get();

  if (!user) {
    return NextResponse.json(
      { error: "Invalid or expired token" },
      { status: 400 },
    );
  }

  // Best-effort: don't let the user reuse the same password.
  if (await verifyPassword(user.passwordHash, parsed.data.newPassword)) {
    return NextResponse.json(
      { error: "New password must be different from the current one" },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);

  await db
    .update(schema.users)
    .set({
      passwordHash,
      mustResetPassword: false,
      failedLoginCount: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, user.id));

  await db
    .update(schema.passwordResets)
    .set({ usedAt: new Date() })
    .where(eq(schema.passwordResets.id, resetRow.id));

  const employee = await db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .where(eq(schema.employees.userId, user.id))
    .get();

  await createSession({
    id: user.id,
    role: user.role as "admin" | "member" | "viewer",
    employeeId: employee?.id ?? null,
  });

  return NextResponse.json({ ok: true });
}
