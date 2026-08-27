import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

const forgotSchema = z.object({
  email: z.string().email().max(254),
});

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

export async function POST(request: Request) {
  let parsed;
  try {
    parsed = forgotSchema.safeParse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const isProd = process.env.NODE_ENV === "production";
  const baseUrl = process.env.RESET_LINK_BASE_URL ?? "http://localhost:3000";

  // Always respond ok; do not reveal whether the email exists.
  let resetUrl: string | null = null;

  const user = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .get();

  if (user) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

    await db.insert(schema.passwordResets).values({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  }

  if (!isProd && resetUrl) {
    // Dev convenience: surface the link so the flow is testable.
    console.log(`[dev] password reset link for ${email}: ${resetUrl}`);
  } else {
    // Production: real email send would go here.
    console.log(`[auth] password reset requested for ${email}`);
  }

  return NextResponse.json({
    ok: true,
    ...(isProd || !resetUrl ? {} : { devResetUrl: resetUrl }),
  });
}
