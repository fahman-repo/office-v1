import type { Metadata } from "next";
import { Plus, Plane, Clock, CheckCircle2, PlaneTakeoff } from "lucide-react";
import { db, schema } from "@/lib/db";
import { desc, eq, sql } from "drizzle-orm";
import { DataTable } from "@/components/data-table/data-table";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  businessTripColumns,
  type BusinessTripRow,
} from "@/components/data-table/columns/business-trips-columns";
import { BusinessTripForm } from "@/components/hris/business-trip-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Business Trips",
  description:
    "Request, review, and approve business trips. Two-step approval through direct manager and HR ops.",
};

export default async function BusinessTripsPage() {
  const [tripRows, employees] = await Promise.all([
    db
      .select({
        id: schema.businessTrips.id,
        employeeId: schema.businessTrips.employeeId,
        destination: schema.businessTrips.destination,
        purpose: schema.businessTrips.purpose,
        startDate: schema.businessTrips.startDate,
        endDate: schema.businessTrips.endDate,
        estimatedBudget: schema.businessTrips.estimatedBudget,
        currency: schema.businessTrips.currency,
        transportType: schema.businessTrips.transportType,
        accommodation: schema.businessTrips.accommodation,
        cashAdvanceRequested: schema.businessTrips.cashAdvanceRequested,
        cashAdvanceAmount: schema.businessTrips.cashAdvanceAmount,
        notes: schema.businessTrips.notes,
        status: schema.businessTrips.status,
        managerDecisionBy: schema.businessTrips.managerDecisionBy,
        managerDecisionAt: schema.businessTrips.managerDecisionAt,
        managerComment: schema.businessTrips.managerComment,
        hrDecisionBy: schema.businessTrips.hrDecisionBy,
        hrDecisionAt: schema.businessTrips.hrDecisionAt,
        hrComment: schema.businessTrips.hrComment,
        cancelledAt: schema.businessTrips.cancelledAt,
        cancellationReason: schema.businessTrips.cancellationReason,
        createdAt: schema.businessTrips.createdAt,
        updatedAt: schema.businessTrips.updatedAt,
        employeeFirstName: schema.employees.firstName,
        employeeLastName: schema.employees.lastName,
        employeeEmail: schema.employees.email,
        managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.businessTrips.managerDecisionBy})`,
        hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.businessTrips.hrDecisionBy})`,
      })
      .from(schema.businessTrips)
      .leftJoin(
        schema.employees,
        eq(schema.employees.id, schema.businessTrips.employeeId),
      )
      .orderBy(desc(schema.businessTrips.createdAt)),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
  ]);

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      pending: sql<number>`SUM(CASE WHEN status IN ('pending_manager', 'pending_hr') THEN 1 ELSE 0 END)`,
      approved: sql<number>`SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)`,
      upcoming: sql<number>`SUM(CASE WHEN status = 'approved' AND start_date >= ${Math.floor(Date.now() / 1000)} AND start_date <= ${Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60} THEN 1 ELSE 0 END)`,
    })
    .from(schema.businessTrips);

  const counts = totals ?? { total: 0, pending: 0, approved: 0, upcoming: 0 };

  const data: BusinessTripRow[] = tripRows.map((r) => ({
    ...r,
  }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Business Trips
          </h1>
          <p className="text-sm text-muted-foreground">
            Submit and approve business trip requests. Direct manager first, then HR ops.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              New trip request
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
            <SheetHeader>
              <SheetTitle>New business trip</SheetTitle>
              <SheetDescription>
                Save as a draft, or submit for approval now. Once submitted, your
                direct manager and HR ops will review.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <BusinessTripForm
                requesterOptions={employees.map((e) => ({
                  id: e.id,
                  name: e.name,
                  email: e.email,
                }))}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total requests"
          value={String(counts.total ?? 0)}
          description="All time, any status"
          icon={Plane}
        />
        <StatCard
          title="Pending approval"
          value={String(counts.pending ?? 0)}
          description="Awaiting manager or HR"
          icon={Clock}
        />
        <StatCard
          title="Approved"
          value={String(counts.approved ?? 0)}
          description="Fully approved trips"
          icon={CheckCircle2}
        />
        <StatCard
          title="Upcoming this week"
          value={String(counts.upcoming ?? 0)}
          description="Approved trips starting soon"
          icon={PlaneTakeoff}
        />
      </div>

      <DataTable
        columns={businessTripColumns}
        data={data}
        searchKey="destination"
        searchPlaceholder="Search by destination or purpose…"
        caption="Business trip requests with destination, dates, budget, and approval status."
        columnLabels={{
          requester: "Requester",
          destination: "Destination",
          dates: "Dates",
          estimatedBudget: "Budget",
          status: "Status",
          managerName: "Manager",
          hrName: "HR",
          actions: "Actions",
        }}
        emptyState={{
          title: "No business trips yet",
          description: "File the first request to see it appear here.",
        }}
      />
    </div>
  );
}
