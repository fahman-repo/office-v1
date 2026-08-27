import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getHrApproverId, isHrApprover } from "@/lib/business-trips";
import { BusinessTripDetailTabs } from "@/components/hris/business-trip-detail-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const rows = await db
    .select({ destination: schema.businessTrips.destination })
    .from(schema.businessTrips)
    .where(eq(schema.businessTrips.id, id))
    .limit(1);
  return {
    title: rows[0]?.destination
      ? `Trip to ${rows[0].destination}`
      : "Business trip",
  };
}

const statusVariant: Record<string, "success" | "warning" | "secondary" | "destructive" | "info" | "outline"> = {
  draft: "outline",
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  rejected: "destructive",
  cancelled: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export default async function BusinessTripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const rows = await db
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
      employeeManagerId: schema.employees.managerId,
      managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.businessTrips.managerDecisionBy})`,
      hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.businessTrips.hrDecisionBy})`,
    })
    .from(schema.businessTrips)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.businessTrips.employeeId),
    )
    .where(eq(schema.businessTrips.id, id))
    .limit(1);

  if (rows.length === 0) {
    notFound();
  }

  const trip = rows[0]!;
  const me = await getCurrentUser();

  // Demo: the hardcoded admin user is treated as both an HR approver and (for
  // any pending_manager request where the requester has no manager, or for
  // general access) a global approver. In a real auth integration, we'd look
  // up the current user's employee record and check their role.
  const hrApproverId = await getHrApproverId();
  const isHr = hrApproverId ? await isHrApprover(hrApproverId) : false;
  const currentUserIsHr = me?.id === "admin" || isHr;

  // For the manager step: the current user can act if they are the requester's
  // direct manager. The hardcoded admin can always act as a fallback.
  const currentUserIsManager =
    me?.id === "admin" ||
    (trip.employeeManagerId != null && me?.id === trip.employeeManagerId);

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/business-trips">
            <ChevronLeft aria-hidden="true" className="size-4" />
            All trips
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Trip to {trip.destination}
          </h1>
          <p className="text-sm text-muted-foreground">
            Requested by {trip.employeeFirstName} {trip.employeeLastName} ·{" "}
            {trip.employeeEmail}
          </p>
        </div>
        <Badge
          variant={statusVariant[trip.status] ?? "secondary"}
          className="capitalize"
        >
          {statusLabel[trip.status] ?? trip.status}
        </Badge>
      </div>

      <BusinessTripDetailTabs
        trip={{
          id: trip.id,
          employeeId: trip.employeeId,
          destination: trip.destination,
          purpose: trip.purpose,
          startDate: trip.startDate,
          endDate: trip.endDate,
          estimatedBudget: trip.estimatedBudget,
          currency: trip.currency,
          transportType: trip.transportType,
          accommodation: trip.accommodation,
          cashAdvanceRequested: trip.cashAdvanceRequested,
          cashAdvanceAmount: trip.cashAdvanceAmount,
          notes: trip.notes,
          status: trip.status,
          managerDecisionBy: trip.managerDecisionBy,
          managerDecisionAt: trip.managerDecisionAt,
          managerComment: trip.managerComment,
          hrDecisionBy: trip.hrDecisionBy,
          hrDecisionAt: trip.hrDecisionAt,
          hrComment: trip.hrComment,
          cancelledAt: trip.cancelledAt,
          cancellationReason: trip.cancellationReason,
          createdAt: trip.createdAt,
          updatedAt: trip.updatedAt,
          employeeFirstName: trip.employeeFirstName,
          employeeLastName: trip.employeeLastName,
          employeeEmail: trip.employeeEmail,
          managerName: trip.managerName,
          hrName: trip.hrName,
          currentUserIsHr,
          currentUserIsManager,
        }}
      />
    </div>
  );
}
