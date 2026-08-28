import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus, Car, Clock, CheckCircle2, Truck } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getEffectivePermissions } from "@/lib/permissions/guards";
import { sql, eq, asc } from "drizzle-orm";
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
import { CarpoolDataTable } from "@/components/carpool/carpool-data-table";
import { CarpoolForm } from "@/components/carpool/carpool-form";
import type { CarpoolRow } from "@/components/data-table/columns/carpool-columns";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Carpool Requests",
  description:
    "Request an office car (with driver or self-drive), with a ride-hailing fallback when no office car is available.",
};

export default async function CarpoolPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const permissions = await getEffectivePermissions(user);
  if (!permissions.has("carpool_requests.view")) {
    redirect("/dashboard");
  }
  const canCreate = permissions.has("carpool_requests.create");
  const canUpdate = permissions.has("carpool_requests.update");
  const canDelete = permissions.has("carpool_requests.delete");

  const [requestRows, employees, totals] = await Promise.all([
    db
      .select({
        id: schema.carpoolRequests.id,
        requesterId: schema.carpoolRequests.requesterId,
        purpose: schema.carpoolRequests.purpose,
        customPurpose: schema.carpoolRequests.customPurpose,
        pickupLocation: schema.carpoolRequests.pickupLocation,
        dropoffLocation: schema.carpoolRequests.dropoffLocation,
        pickupAt: schema.carpoolRequests.pickupAt,
        passengerCount: schema.carpoolRequests.passengerCount,
        mode: schema.carpoolRequests.mode,
        fallbackToRideHailing: schema.carpoolRequests.fallbackToRideHailing,
        estimatedRideHailingCost: schema.carpoolRequests.estimatedRideHailingCost,
        currency: schema.carpoolRequests.currency,
        driverLicenseNumber: schema.carpoolRequests.driverLicenseNumber,
        notes: schema.carpoolRequests.notes,
        status: schema.carpoolRequests.status,
        assignedCarId: schema.carpoolRequests.assignedCarId,
        assignedDriverId: schema.carpoolRequests.assignedDriverId,
        dispatchedAt: schema.carpoolRequests.dispatchedAt,
        dispatchedById: schema.carpoolRequests.dispatchedById,
        completedAt: schema.carpoolRequests.completedAt,
        actualReturnAt: schema.carpoolRequests.actualReturnAt,
        completionNotes: schema.carpoolRequests.completionNotes,
        managerDecisionBy: schema.carpoolRequests.managerDecisionBy,
        managerDecisionAt: schema.carpoolRequests.managerDecisionAt,
        managerComment: schema.carpoolRequests.managerComment,
        opsDecisionBy: schema.carpoolRequests.opsDecisionBy,
        opsDecisionAt: schema.carpoolRequests.opsDecisionAt,
        opsComment: schema.carpoolRequests.opsComment,
        cancelledAt: schema.carpoolRequests.cancelledAt,
        cancellationReason: schema.carpoolRequests.cancellationReason,
        createdAt: schema.carpoolRequests.createdAt,
        updatedAt: schema.carpoolRequests.updatedAt,
        requesterFirstName: schema.employees.firstName,
        requesterLastName: schema.employees.lastName,
        requesterEmail: schema.employees.email,
        managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.carpoolRequests.managerDecisionBy})`,
        opsName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.carpoolRequests.opsDecisionBy})`,
        assignedCarPlate: sql<string | null>`(SELECT c.plate_number FROM cars c WHERE c.id = ${schema.carpoolRequests.assignedCarId})`,
        assignedCarName: sql<string | null>`(SELECT c.name FROM cars c WHERE c.id = ${schema.carpoolRequests.assignedCarId})`,
        assignedDriverName: sql<string | null>`(SELECT e4.first_name || ' ' || e4.last_name FROM employees e4 WHERE e4.id = ${schema.carpoolRequests.assignedDriverId})`,
      })
      .from(schema.carpoolRequests)
      .leftJoin(
        schema.employees,
        eq(schema.employees.id, schema.carpoolRequests.requesterId),
      )
      .orderBy(asc(schema.carpoolRequests.pickupAt)),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .orderBy(schema.employees.firstName),
    db
      .select({
        total: sql<number>`COUNT(*)`,
        pending: sql<number>`SUM(CASE WHEN status IN ('pending_manager', 'pending_ops') THEN 1 ELSE 0 END)`,
        dispatched: sql<number>`SUM(CASE WHEN status = 'dispatched' THEN 1 ELSE 0 END)`,
        today: sql<number>`SUM(CASE WHEN pickup_at >= ${Math.floor(new Date(new Date().setHours(0, 0, 0, 0)).getTime() / 1000)} AND pickup_at < ${Math.floor(new Date(new Date().setHours(24, 0, 0, 0)).getTime() / 1000)} THEN 1 ELSE 0 END)`,
      })
      .from(schema.carpoolRequests),
  ]);

  const counts = totals[0] ?? { total: 0, pending: 0, dispatched: 0, today: 0 };
  const data: CarpoolRow[] = requestRows;

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Carpool Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Request an office car (with driver or self-drive) or fall back to ride-hailing. Approved by manager, then dispatched by Ops.
          </p>
        </div>
        {canCreate && (
          <Sheet>
            <SheetTrigger asChild>
              <Button>
                <Plus aria-hidden="true" className="size-4" />
                New carpool request
              </Button>
            </SheetTrigger>
            <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
              <SheetHeader>
                <SheetTitle>New carpool request</SheetTitle>
                <SheetDescription>
                  Save as draft, or submit for approval. Once approved, Ops will assign a car and driver.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-4">
                <CarpoolForm
                  requesterOptions={employees.map((e) => ({
                    id: e.id,
                    name: e.name,
                    email: e.email,
                  }))}
                />
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total requests"
          value={String(counts.total ?? 0)}
          description="All time, any status"
          icon={Car}
        />
        <StatCard
          title="Pending approval"
          value={String(counts.pending ?? 0)}
          description="Awaiting manager or Ops"
          icon={Clock}
        />
        <StatCard
          title="Dispatched"
          value={String(counts.dispatched ?? 0)}
          description="Currently in progress"
          icon={Truck}
        />
        <StatCard
          title="Today's pickups"
          value={String(counts.today ?? 0)}
          description="Scheduled for today"
          icon={CheckCircle2}
        />
      </div>

      <CarpoolDataTable
        rows={data}
        canUpdate={canUpdate}
        canDelete={canDelete}
      />
    </div>
  );
}
