import type { Metadata } from "next";
import { DollarSign, Users, Package, ShoppingCart } from "lucide-react";
import { db, schema } from "@/lib/db";
import { sql, eq, desc } from "drizzle-orm";
import { StatCard } from "@/components/dashboard/stat-card";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { formatCurrency, formatNumber } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Overview",
  description: "Business at a glance for the last 30 days.",
};

export default async function DashboardPage() {
  const nowSec = Math.floor(Date.now() / 1000);
  const monthAgoSec = nowSec - 60 * 60 * 24 * 30;
  const prevMonthStartSec = nowSec - 60 * 60 * 24 * 60;

  const [
    totalRevenueRow,
    prevRevenueRow,
    customerCountRow,
    productCountRow,
    orderCountRow,
    recent,
    monthlyRevenue,
  ] = await Promise.all([
    db
      .select({ total: sql<number>`COALESCE(SUM(${schema.orders.total}), 0)` })
      .from(schema.orders)
      .where(sql`${schema.orders.createdAt} >= ${monthAgoSec}`),
    db
      .select({ total: sql<number>`COALESCE(SUM(${schema.orders.total}), 0)` })
      .from(schema.orders)
      .where(
        sql`${schema.orders.createdAt} >= ${prevMonthStartSec} AND ${schema.orders.createdAt} < ${monthAgoSec}`,
      ),
    db.select({ count: sql<number>`COUNT(*)` }).from(schema.customers),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.products)
      .where(eq(schema.products.status, "active")),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.orders)
      .where(sql`${schema.orders.createdAt} >= ${monthAgoSec}`),
    db
      .select({
        id: schema.orders.id,
        customerName: schema.customers.name,
        productName: schema.products.name,
        total: schema.orders.total,
        status: schema.orders.status,
        createdAt: schema.orders.createdAt,
      })
      .from(schema.orders)
      .leftJoin(schema.customers, eq(schema.orders.customerId, schema.customers.id))
      .leftJoin(schema.products, eq(schema.orders.productId, schema.products.id))
      .orderBy(desc(schema.orders.createdAt))
      .limit(6),
    db
      .select({
        month: sql<string>`strftime('%b', datetime(${schema.orders.createdAt}, 'unixepoch'))`,
        revenue: sql<number>`COALESCE(SUM(${schema.orders.total}), 0)`,
      })
      .from(schema.orders)
      .groupBy(sql`strftime('%Y-%m', datetime(${schema.orders.createdAt}, 'unixepoch'))`)
      .orderBy(sql`strftime('%Y-%m', datetime(${schema.orders.createdAt}, 'unixepoch'))`),
  ]);

  const totalRevenue = Number(totalRevenueRow[0]?.total ?? 0);
  const prevRevenue = Number(prevRevenueRow[0]?.total ?? 0);
  const revenueChange =
    prevRevenue > 0
      ? ((totalRevenue - prevRevenue) / prevRevenue) * 100
      : 0;

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthMap = new Map(monthlyRevenue.map((r) => [r.month, Number(r.revenue)]));
  const chartData = monthNames.map((m) => ({
    month: m,
    revenue: monthMap.get(m) ?? 0,
  }));

  const recentOrders = recent.map((r) => ({
    id: r.id,
    customerName: r.customerName ?? "—",
    productName: r.productName ?? "—",
    total: r.total,
    status: r.status,
    createdAt: r.createdAt,
  }));

  return (
    <div className="enter-up space-y-4 sm:space-y-6">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Overview
        </h1>
        <p className="text-sm text-muted-foreground">
          Your business at a glance for the last 30 days.
        </p>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(totalRevenue)}
          change={revenueChange}
          description="vs. previous period"
          icon={DollarSign}
          iconClassName="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          title="Customers"
          value={formatNumber(Number(customerCountRow[0]?.count ?? 0))}
          description="total accounts"
          icon={Users}
          iconClassName="bg-blue-500/10 text-blue-600 dark:text-blue-400"
        />
        <StatCard
          title="Active Products"
          value={formatNumber(Number(productCountRow[0]?.count ?? 0))}
          description="in catalog"
          icon={Package}
          iconClassName="bg-violet-500/10 text-violet-600 dark:text-violet-400"
        />
        <StatCard
          title="Orders"
          value={formatNumber(Number(orderCountRow[0]?.count ?? 0))}
          description="last 30 days"
          icon={ShoppingCart}
          iconClassName="bg-amber-500/10 text-amber-600 dark:text-amber-400"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-7">
        <div className="xl:col-span-4">
          <RevenueChart data={chartData} />
        </div>
        <div className="xl:col-span-3">
          <RecentOrders orders={recentOrders} />
        </div>
      </div>
    </div>
  );
}
