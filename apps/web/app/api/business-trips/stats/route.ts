import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { sql, eq, and, gte } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "business_trips", "view"); } catch (res) { return res as Response; }
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const oneWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [totals, monthlyBudget, upcoming] = await Promise.all([
    db
      .select({
        total: sql<number>`COUNT(*)`,
        draft: sql<number>`SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END)`,
        pendingManager: sql<number>`SUM(CASE WHEN status = 'pending_manager' THEN 1 ELSE 0 END)`,
        pendingHr: sql<number>`SUM(CASE WHEN status = 'pending_hr' THEN 1 ELSE 0 END)`,
        approved: sql<number>`SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)`,
        rejected: sql<number>`SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END)`,
        cancelled: sql<number>`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`,
      })
      .from(schema.businessTrips),
    db
      .select({
        total: sql<number>`COALESCE(SUM(estimated_budget), 0)`,
      })
      .from(schema.businessTrips)
      .where(
        and(
          eq(schema.businessTrips.status, "approved"),
          gte(schema.businessTrips.createdAt, startOfMonth),
        ),
      ),
    db
      .select({
        total: sql<number>`COUNT(*)`,
      })
      .from(schema.businessTrips)
      .where(
        and(
          eq(schema.businessTrips.status, "approved"),
          gte(schema.businessTrips.startDate, now),
          sql`${schema.businessTrips.startDate} <= ${oneWeek}`,
        ),
      ),
  ]);

  const t = totals[0] ?? {
    total: 0,
    draft: 0,
    pendingManager: 0,
    pendingHr: 0,
    approved: 0,
    rejected: 0,
    cancelled: 0,
  };

  return NextResponse.json({
    total: Number(t.total ?? 0),
    draft: Number(t.draft ?? 0),
    pendingManager: Number(t.pendingManager ?? 0),
    pendingHr: Number(t.pendingHr ?? 0),
    approved: Number(t.approved ?? 0),
    rejected: Number(t.rejected ?? 0),
    cancelled: Number(t.cancelled ?? 0),
    approvedThisMonthBudget: Number(monthlyBudget[0]?.total ?? 0),
    upcomingThisWeek: Number(upcoming[0]?.total ?? 0),
  });
}
