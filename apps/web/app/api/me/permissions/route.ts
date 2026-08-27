import { NextResponse } from "next/server";
import { requireUser } from "@/lib/api-guard";
import { getEffectivePermissions } from "@/lib/permissions/guards";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try {
    user = await requireUser();
  } catch (res) {
    return res as Response;
  }

  const perms = await getEffectivePermissions(user);

  let permissionRole: { id: string; name: string } | null = null;
  if (user.permissionRoleId) {
    const [role] = await db
      .select({ id: schema.permissionRoles.id, name: schema.permissionRoles.name })
      .from(schema.permissionRoles)
      .where(eq(schema.permissionRoles.id, user.permissionRoleId));
    permissionRole = role ?? null;
  }

  return NextResponse.json({
    permissionRole,
    permissions: Array.from(perms).sort(),
  });
}