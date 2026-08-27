import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createSession, requireRole, requireUser } from "@/lib/session";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(256),
  name: z.string().min(1).max(120),
  role: z.enum(["admin", "member", "viewer"]).optional(),
});

/**
 * Admin-only user provisioning. Public self-signup is intentionally not
 * exposed in v1 — accounts are created by an existing admin, who then
 * shares credentials out-of-band.
 */
export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  try {
    requireRole(actor, "admin");
  } catch (res) {
    return res as Response;
  }

  let parsed;
  try {
    parsed = signupSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .get();
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 },
    );
  }

  const [created] = await db
    .insert(schema.users)
    .values({
      name: parsed.data.name,
      email,
      passwordHash,
      role: parsed.data.role ?? "member",
      mustResetPassword: true,
      emailVerified: false,
    })
    .returning();

  return NextResponse.json(
    {
      ok: true,
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
      },
    },
    { status: 201 },
  );
}
