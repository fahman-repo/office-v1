import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { sql } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "cars", "view"); } catch (res) { return res as Response; }
  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      available: sql<number>`SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END)`,
      inUse: sql<number>`SUM(CASE WHEN status = 'in_use' THEN 1 ELSE 0 END)`,
      maintenance: sql<number>`SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END)`,
      retired: sql<number>`SUM(CASE WHEN status = 'retired' THEN 1 ELSE 0 END)`,
    })
    .from(schema.cars);

  const t = totals ?? {
    total: 0,
    available: 0,
    inUse: 0,
    maintenance: 0,
    retired: 0,
  };
  return NextResponse.json({
    total: Number(t.total ?? 0),
    available: Number(t.available ?? 0),
    inUse: Number(t.inUse ?? 0),
    maintenance: Number(t.maintenance ?? 0),
    retired: Number(t.retired ?? 0),
  });
}
