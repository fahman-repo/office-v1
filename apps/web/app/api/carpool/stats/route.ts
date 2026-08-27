import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { sql, eq, and, gte } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "carpool_requests", "view"); } catch (res) { return res as Response; }
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  const oneWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [totals, today, week, dispatched] = await Promise.all([
    db
      .select({
        total: sql<number>`COUNT(*)`,
        draft: sql<number>`SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END)`,
        pendingManager: sql<number>`SUM(CASE WHEN status = 'pending_manager' THEN 1 ELSE 0 END)`,
        pendingOps: sql<number>`SUM(CASE WHEN status = 'pending_ops' THEN 1 ELSE 0 END)`,
        approved: sql<number>`SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)`,
        dispatched: sql<number>`SUM(CASE WHEN status = 'dispatched' THEN 1 ELSE 0 END)`,
        completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
        rejected: sql<number>`SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END)`,
        cancelled: sql<number>`SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)`,
      })
      .from(schema.carpoolRequests),
    db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.carpoolRequests)
      .where(
        and(
          gte(schema.carpoolRequests.pickupAt, startOfDay),
          sql`${schema.carpoolRequests.pickupAt} < ${endOfDay}`,
        ),
      ),
    db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.carpoolRequests)
      .where(
        and(
          gte(schema.carpoolRequests.pickupAt, now),
          sql`${schema.carpoolRequests.pickupAt} <= ${oneWeek}`,
        ),
      ),
    db
      .select({ total: sql<number>`COUNT(*)` })
      .from(schema.carpoolRequests)
      .where(eq(schema.carpoolRequests.status, "dispatched")),
  ]);

  const t = totals[0] ?? {
    total: 0,
    draft: 0,
    pendingManager: 0,
    pendingOps: 0,
    approved: 0,
    dispatched: 0,
    completed: 0,
    rejected: 0,
    cancelled: 0,
  };

  return NextResponse.json({
    total: Number(t.total ?? 0),
    draft: Number(t.draft ?? 0),
    pendingManager: Number(t.pendingManager ?? 0),
    pendingOps: Number(t.pendingOps ?? 0),
    approved: Number(t.approved ?? 0),
    dispatched: Number(t.dispatched ?? 0),
    completed: Number(t.completed ?? 0),
    rejected: Number(t.rejected ?? 0),
    cancelled: Number(t.cancelled ?? 0),
    todayPickups: Number(today[0]?.total ?? 0),
    weekPickups: Number(week[0]?.total ?? 0),
    activeDispatch: Number(dispatched[0]?.total ?? 0),
  });
}
