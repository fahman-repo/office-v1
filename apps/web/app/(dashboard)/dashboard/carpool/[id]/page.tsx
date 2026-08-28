import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getEffectivePermissions } from "@/lib/permissions/guards";
import { getAvailableCars, getAvailableDrivers, isOpsApprover } from "@/lib/carpool";
import { CarpoolDetailTabs } from "@/components/carpool/carpool-detail-tabs";
import { CarpoolStatusBadge } from "@/components/carpool/carpool-status-badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const rows = await db
    .select({ pickupLocation: schema.carpoolRequests.pickupLocation })
    .from(schema.carpoolRequests)
    .where(eq(schema.carpoolRequests.id, id))
    .limit(1);
  return {
    title: rows[0]?.pickupLocation
      ? `Carpool to ${rows[0].pickupLocation}`
      : "Carpool request",
  };
}

export default async function CarpoolDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const rows = await db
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
      requesterManagerId: schema.employees.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.carpoolRequests.managerDecisionBy})`,
      opsName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.carpoolRequests.opsDecisionBy})`,
    })
    .from(schema.carpoolRequests)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.carpoolRequests.requesterId),
    )
    .where(eq(schema.carpoolRequests.id, id))
    .limit(1);

  if (rows.length === 0) {
    notFound();
  }

  const request = rows[0]!;
  const me = await getCurrentUser();
  if (!me) {
    notFound();
  }
  const permissions = await getEffectivePermissions(me);
  if (!permissions.has("carpool_requests.view")) {
    notFound();
  }
  const canUpdate = permissions.has("carpool_requests.update");

  const isAdmin = me.role === "admin";
  const currentUserIsManager =
    isAdmin ||
    (request.requesterManagerId != null && me?.id === request.requesterManagerId);
  const currentUserIsOps =
    isAdmin || (!!me?.id && (await isOpsApprover(me.id)));

  // For the dispatch dialog, also load available cars + drivers.
  const [availableCars, availableDrivers] = await Promise.all([
    getAvailableCars(),
    getAvailableDrivers(),
  ]);

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/carpool">
            <ChevronLeft aria-hidden="true" className="size-4" />
            All carpool requests
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Carpool to {request.pickupLocation}
          </h1>
          <p className="text-sm text-muted-foreground">
            Requested by {request.requesterFirstName} {request.requesterLastName}{" "}
            · {request.requesterEmail}
          </p>
        </div>
        <CarpoolStatusBadge status={request.status} />
      </div>

      <CarpoolDetailTabs
        request={{
          id: request.id,
          requesterId: request.requesterId,
          purpose: request.purpose,
          customPurpose: request.customPurpose,
          pickupLocation: request.pickupLocation,
          dropoffLocation: request.dropoffLocation,
          pickupAt: request.pickupAt,
          passengerCount: request.passengerCount,
          mode: request.mode,
          fallbackToRideHailing: request.fallbackToRideHailing,
          estimatedRideHailingCost: request.estimatedRideHailingCost,
          currency: request.currency,
          driverLicenseNumber: request.driverLicenseNumber,
          notes: request.notes,
          status: request.status,
          assignedCarId: request.assignedCarId,
          assignedDriverId: request.assignedDriverId,
          assignedCarPlate: null,
          assignedCarName: null,
          assignedDriverName: null,
          dispatchedAt: request.dispatchedAt,
          completedAt: request.completedAt,
          actualReturnAt: request.actualReturnAt,
          completionNotes: request.completionNotes,
          managerDecisionBy: request.managerDecisionBy,
          managerDecisionAt: request.managerDecisionAt,
          managerComment: request.managerComment,
          opsDecisionBy: request.opsDecisionBy,
          opsDecisionAt: request.opsDecisionAt,
          opsComment: request.opsComment,
          cancelledAt: request.cancelledAt,
          cancellationReason: request.cancellationReason,
          createdAt: request.createdAt,
          updatedAt: request.updatedAt,
          requesterFirstName: request.requesterFirstName,
          requesterLastName: request.requesterLastName,
          requesterEmail: request.requesterEmail,
          managerName: request.managerName,
          opsName: request.opsName,
          currentUserIsManager,
          currentUserIsOps,
          canUpdate,
          availableCars: availableCars.map((c) => ({
            id: c.id,
            label: `${c.plateNumber} — ${c.name} (${c.capacity} seats)`,
          })),
          availableDrivers: availableDrivers.map((d) => ({
            id: d.id,
            label: `${d.name} — ${d.email}`,
          })),
        }}
      />
    </div>
  );
}
