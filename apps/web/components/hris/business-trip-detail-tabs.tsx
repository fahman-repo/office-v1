"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Clock, X } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { BusinessTripDecisionDialog } from "@/components/hris/business-trip-decision-dialog";

export type BusinessTripDetail = {
  id: string;
  employeeId: string;
  destination: string;
  purpose: string;
  startDate: Date | string;
  endDate: Date | string;
  estimatedBudget: number;
  currency: string;
  transportType: string;
  accommodation: string;
  cashAdvanceRequested: boolean;
  cashAdvanceAmount: number | null;
  notes: string | null;
  status: string;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | string | null;
  managerComment: string | null;
  hrDecisionBy: string | null;
  hrDecisionAt: Date | string | null;
  hrComment: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  managerName: string | null;
  hrName: string | null;
  currentUserIsManager: boolean;
  currentUserIsHr: boolean;
};

const statusVariant: Record<
  string,
  "success" | "warning" | "secondary" | "destructive" | "info" | "outline"
> = {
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

const transportLabel: Record<string, string> = {
  plane: "Plane",
  train: "Train",
  car: "Car",
  bus: "Bus",
  ship: "Ship",
  other: "Other",
};

const accommodationLabel: Record<string, string> = {
  hotel: "Hotel",
  guesthouse: "Guesthouse / Airbnb",
  relative: "Staying with relatives",
  none: "None / day trip",
};

function dayCount(start: Date | string, end: Date | string): number {
  const s = new Date(start);
  const e = new Date(end);
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1);
}

function requesterName(t: BusinessTripDetail): string {
  if (t.employeeFirstName && t.employeeLastName) {
    return `${t.employeeFirstName} ${t.employeeLastName}`;
  }
  return "—";
}

export function BusinessTripDetailTabs({ trip }: { trip: BusinessTripDetail }) {
  const isPendingManager = trip.status === "pending_manager";
  const isPendingHr = trip.status === "pending_hr";
  const [decision, setDecision] = React.useState<null | {
    step: "manager" | "hr";
    verdict: "approved" | "rejected";
  }>(null);

  return (
    <>
      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="itinerary">Itinerary</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Request</CardTitle>
              <CardDescription>
                Filed {formatDateTime(trip.createdAt)} by {requesterName(trip)}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Row label="Destination" value={trip.destination} />
              <Row label="Status">
                <Badge
                  variant={statusVariant[trip.status] ?? "secondary"}
                  className="capitalize"
                >
                  {statusLabel[trip.status] ?? trip.status}
                </Badge>
              </Row>
              <Row label="Departure" value={formatDate(trip.startDate)} />
              <Row label="Return" value={formatDate(trip.endDate)} />
              <Row
                label="Duration"
                value={`${dayCount(trip.startDate, trip.endDate)} days`}
              />
              <Row
                label="Budget"
                value={formatCurrency(trip.estimatedBudget, trip.currency)}
              />
              <Row label="Transport" value={transportLabel[trip.transportType] ?? trip.transportType} />
              <Row
                label="Accommodation"
                value={accommodationLabel[trip.accommodation] ?? trip.accommodation}
              />
              {trip.cashAdvanceRequested && (
                <Row
                  label="Cash advance"
                  value={
                    trip.cashAdvanceAmount != null
                      ? formatCurrency(trip.cashAdvanceAmount, trip.currency)
                      : "Requested (no amount set)"
                  }
                />
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Purpose</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm whitespace-pre-line">{trip.purpose}</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="itinerary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Itinerary</CardTitle>
              <CardDescription>
                Trip from {formatDate(trip.startDate)} to {formatDate(trip.endDate)} —{" "}
                {dayCount(trip.startDate, trip.endDate)} days.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-s ps-6">
                <li className="relative">
                  <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-emerald-500 ring-2 ring-background" />
                  <p className="text-sm font-medium">Departure — {formatDate(trip.startDate)}</p>
                  <p className="text-xs text-muted-foreground">
                    {transportLabel[trip.transportType] ?? trip.transportType} to {trip.destination}
                  </p>
                </li>
                <li className="relative">
                  <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-blue-500 ring-2 ring-background" />
                  <p className="text-sm font-medium">Stay in {trip.destination}</p>
                  <p className="text-xs text-muted-foreground">
                    {accommodationLabel[trip.accommodation] ?? trip.accommodation}
                  </p>
                </li>
                <li className="relative">
                  <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-rose-500 ring-2 ring-background" />
                  <p className="text-sm font-medium">Return — {formatDate(trip.endDate)}</p>
                  <p className="text-xs text-muted-foreground">
                    {transportLabel[trip.transportType] ?? trip.transportType} back from {trip.destination}
                  </p>
                </li>
              </ol>
              {trip.notes && (
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Notes
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-line">{trip.notes}</p>
                </div>
              )}
              {trip.cancellationReason && (
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Cancellation reason
                  </p>
                  <p className="mt-1 text-sm">{trip.cancellationReason}</p>
                  {trip.cancelledAt && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Cancelled on {formatDateTime(trip.cancelledAt)}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="space-y-4">
          <ApprovalStep
            step={1}
            title="Direct manager"
            actorName={trip.managerName}
            decidedAt={trip.managerDecisionAt}
            comment={trip.managerComment}
            isActive={isPendingManager}
            decision="pending"
            canAct={isPendingManager && trip.currentUserIsManager}
            onApprove={() =>
              setDecision({ step: "manager", verdict: "approved" })
            }
            onReject={() =>
              setDecision({ step: "manager", verdict: "rejected" })
            }
          />
          <ApprovalStep
            step={2}
            title="HR ops"
            actorName={trip.hrName}
            decidedAt={trip.hrDecisionAt}
            comment={trip.hrComment}
            isActive={isPendingHr}
            decision={
              trip.hrDecisionAt
                ? trip.status === "approved"
                  ? "approved"
                  : "rejected"
                : "pending"
            }
            canAct={isPendingHr && trip.currentUserIsHr}
            onApprove={() =>
              setDecision({ step: "hr", verdict: "approved" })
            }
            onReject={() =>
              setDecision({ step: "hr", verdict: "rejected" })
            }
          />
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit trail</CardTitle>
              <CardDescription>
                Every change to this trip is recorded. View the full history in the
                audit log filtered to this request.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Row label="Created" value={formatDateTime(trip.createdAt)} />
              <Row label="Last updated" value={formatDateTime(trip.updatedAt)} />
              {trip.managerDecisionAt && (
                <Row
                  label={`Manager ${trip.status === "approved" || trip.status === "rejected" ? "decision" : "update"}`}
                  value={`${trip.managerName ?? "—"} on ${formatDateTime(trip.managerDecisionAt)}`}
                />
              )}
              {trip.hrDecisionAt && (
                <Row
                  label="HR decision"
                  value={`${trip.hrName ?? "—"} on ${formatDateTime(trip.hrDecisionAt)}`}
                />
              )}
              <div className="pt-2">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/dashboard/audit-logs?entity=business_trip&q=${encodeURIComponent(trip.id)}`}
                  >
                    Open in audit log
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {decision && (
        <BusinessTripDecisionDialog
          tripId={trip.id}
          step={decision.step}
          decision={decision.verdict}
          destination={trip.destination}
          open
          onOpenChange={(open) => {
            if (!open) setDecision(null);
          }}
        />
      )}
    </>
  );
}

function ApprovalStep({
  step,
  title,
  actorName,
  decidedAt,
  comment,
  isActive,
  decision,
  canAct,
  onApprove,
  onReject,
}: {
  step: number;
  title: string;
  actorName: string | null;
  decidedAt: Date | string | null;
  comment: string | null;
  isActive: boolean;
  decision: "pending" | "approved" | "rejected";
  canAct: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {step}
              </span>
              {title}
            </CardTitle>
            <CardDescription>
              {decision === "pending" && !decidedAt && isActive && (
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <Clock aria-hidden="true" className="size-3.5" /> Awaiting decision
                </span>
              )}
              {decision === "pending" && !decidedAt && !isActive && (
                <span className="text-muted-foreground">Not yet reached</span>
              )}
              {decidedAt && decision === "approved" && (
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <Check aria-hidden="true" className="size-3.5" /> Approved by {actorName ?? "—"} on {formatDateTime(decidedAt)}
                </span>
              )}
              {decidedAt && decision === "rejected" && (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <X aria-hidden="true" className="size-3.5" /> Rejected by {actorName ?? "—"} on {formatDateTime(decidedAt)}
                </span>
              )}
            </CardDescription>
          </div>
          {decision === "approved" && <Badge variant="success">Approved</Badge>}
          {decision === "rejected" && <Badge variant="destructive">Rejected</Badge>}
          {decision === "pending" && isActive && (
            <Badge variant="warning">Pending</Badge>
          )}
        </div>
      </CardHeader>
      {(comment || canAct) && (
        <CardContent className="space-y-4">
          {comment && (
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Comment
              </p>
              <p className="mt-1 text-sm whitespace-pre-line">{comment}</p>
            </div>
          )}
          {canAct && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={onApprove}>
                <Check aria-hidden="true" className="size-4" />
                Approve
              </Button>
              <Button variant="destructive" onClick={onReject}>
                <X aria-hidden="true" className="size-4" />
                Reject
              </Button>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

function Row({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm">
        {children ?? <span className="text-foreground">{value}</span>}
      </div>
    </div>
  );
}
