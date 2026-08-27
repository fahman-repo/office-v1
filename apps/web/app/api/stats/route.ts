import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { sql } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "dashboard", "view"); } catch (res) { return res as Response; }
  const now = Math.floor(Date.now() / 1000);
  const monthAgoSec = now - 60 * 60 * 24 * 30;

  const [
    totalRevenue,
    customerCount,
    activeProducts,
    recentOrders,
    statusBreakdown,
  ] = await Promise.all([
    db
      .select({ total: sql<number>`COALESCE(SUM(${schema.orders.total}), 0)` })
      .from(schema.orders),
    db.select({ count: sql<number>`COUNT(*)` }).from(schema.customers),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.products)
      .where(sql`${schema.products.status} = 'active'`),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.orders)
      .where(sql`${schema.orders.createdAt} >= ${monthAgoSec}`),
    db
      .select({
        status: schema.orders.status,
        count: sql<number>`COUNT(*)`,
      })
      .from(schema.orders)
      .groupBy(schema.orders.status),
  ]);

  return NextResponse.json({
    totalRevenue: Number(totalRevenue[0]?.total ?? 0),
    customerCount: Number(customerCount[0]?.count ?? 0),
    activeProducts: Number(activeProducts[0]?.count ?? 0),
    recentOrders: Number(recentOrders[0]?.count ?? 0),
    statusBreakdown: statusBreakdown.map((s) => ({
      status: s.status,
      count: Number(s.count),
    })),
  });
}
