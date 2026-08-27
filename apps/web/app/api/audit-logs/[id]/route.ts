import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "audit_logs", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const [entry] = await db
    .select()
    .from(schema.auditLogs)
    .where(eq(schema.auditLogs.id, id));
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(entry);
}
