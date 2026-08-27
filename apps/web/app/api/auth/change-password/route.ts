import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const schema$ = z.object({
  currentPassword: z.string().min(1).max(256),
  newPassword: z.string().min(8).max(256),
});

export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }

  let parsed;
  try {
    parsed = schema$.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Current password and a new password (min 8) are required" },
      { status: 400 },
    );
  }

  const row = await db
    .select({
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(eq(schema.users.id, actor.id))
    .get();

  if (!row || !(await verifyPassword(row.passwordHash, parsed.data.currentPassword))) {
    return NextResponse.json(
      { error: "Current password is incorrect" },
      { status: 401 },
    );
  }

  if (await verifyPassword(row.passwordHash, parsed.data.newPassword)) {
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
    .where(eq(schema.users.id, actor.id));

  return NextResponse.json({ ok: true });
}
