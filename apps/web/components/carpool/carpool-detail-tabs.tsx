"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Clock, X, Car, UserCog, CheckCircle2 } from "lucide-react";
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
import { CarpoolStatusBadge } from "@/components/carpool/carpool-status-badge";
import { CarpoolDecisionDialog } from "@/components/carpool/carpool-decision-dialog";
import { CarpoolDispatchDialog } from "@/components/carpool/carpool-dispatch-dialog";
import { CarpoolCompleteDialog } from "@/components/carpool/carpool-complete-dialog";

export type CarpoolDetail = {
  id: string;
  requesterId: string;
  purpose: string;
  customPurpose: string | null;
  pickupLocation: string;
  dropoffLocation: string;
  pickupAt: Date | string;
  passengerCount: number;
  mode: string;
  fallbackToRideHailing: boolean;
  estimatedRideHailingCost: number | null;
  currency: string;
  driverLicenseNumber: string | null;
  notes: string | null;
  status: string;
  assignedCarId: string | null;
  assignedDriverId: string | null;
  assignedCarPlate: string | null;
  assignedCarName: string | null;
  assignedDriverName: string | null;
  dispatchedAt: Date | string | null;
  completedAt: Date | string | null;
  actualReturnAt: Date | string | null;
  completionNotes: string | null;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | string | null;
  managerComment: string | null;
  opsDecisionBy: string | null;
  opsDecisionAt: Date | string | null;
  opsComment: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  requesterFirstName: string | null;
  requesterLastName: string | null;
  requesterEmail: string | null;
  managerName: string | null;
  opsName: string | null;
  currentUserIsManager: boolean;
  currentUserIsOps: boolean;
  canUpdate: boolean;
  availableCars: { id: string; label: string }[];
  availableDrivers: { id: string; label: string }[];
};

const modeLabel: Record<string, string> = {
  with_driver: "Office car with driver",
  self_drive: "Self-drive",
  ride_hailing: "Ride-hailing",
};

const purposeLabel: Record<string, string> = {
  client_visit: "Client visit",
  office_errand: "Office errand",
  airport_transfer: "Airport transfer",
  event: "Event",
  other: "Other",
};

function requesterName(r: CarpoolDetail): string {
  if (r.requesterFirstName && r.requesterLastName) {
    return `${r.requesterFirstName} ${r.requesterLastName}`;
  }
  return "—";
}

function displayPurpose(r: CarpoolDetail): string {
  if (r.purpose === "other" && r.customPurpose) {
    return `Other — ${r.customPurpose}`;
  }
  return purposeLabel[r.purpose] ?? r.purpose;
}

export function CarpoolDetailTabs({ request }: { request: CarpoolDetail }) {
  const isPendingManager = request.status === "pending_manager";
  const isPendingOps = request.status === "pending_ops";
  const isApproved = request.status === "approved";
  const isDispatched = request.status === "dispatched";
  const summary = `${requesterName(request)} · ${formatDate(request.pickupAt)}`;
  const [decision, setDecision] = React.useState<null | {
    step: "manager" | "ops";
    verdict: "approved" | "rejected";
  }>(null);
  const [dispatchOpen, setDispatchOpen] = React.useState(false);
  const [completeOpen, setCompleteOpen] = React.useState(false);

  return (
    <>
      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trip">Trip</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="dispatch">Dispatch</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Request</CardTitle>
              <CardDescription>
                Filed {formatDateTime(request.createdAt)} by{" "}
                {requesterName(request)}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Row label="Status">
                <CarpoolStatusBadge status={request.status} />
              </Row>
              <Row label="Purpose" value={displayPurpose(request)} />
              <Row label="Mode" value={modeLabel[request.mode] ?? request.mode} />
              <Row label="Passengers" value={String(request.passengerCount)} />
              <Row label="Pickup at" value={formatDateTime(request.pickupAt)} />
              {request.driverLicenseNumber && (
                <Row
                  label="Driver license"
                  value={request.driverLicenseNumber}
                />
              )}
              {request.fallbackToRideHailing && (
                <Row
                  label="Ride-hailing fallback"
                  value={
                    request.estimatedRideHailingCost != null
                      ? formatCurrency(
                          request.estimatedRideHailingCost,
                          request.currency,
                        )
                      : "Enabled (no estimate set)"
                  }
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trip" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Trip</CardTitle>
              <CardDescription>
                Pickup {formatDateTime(request.pickupAt)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-s ps-6">
                <li className="relative">
                  <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-emerald-500 ring-2 ring-background" />
                  <p className="text-sm font-medium">
                    Pickup — {formatDateTime(request.pickupAt)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {request.pickupLocation}
                  </p>
                </li>
                <li className="relative">
                  <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-blue-500 ring-2 ring-background" />
                  <p className="text-sm font-medium">Drop off</p>
                  <p className="text-xs text-muted-foreground">
                    {request.dropoffLocation}
                  </p>
                </li>
                {request.actualReturnAt && (
                  <li className="relative">
                    <span className="absolute -start-[33px] top-1 inline-block size-3 rounded-full bg-rose-500 ring-2 ring-background" />
                    <p className="text-sm font-medium">
                      Returned — {formatDateTime(request.actualReturnAt)}
                    </p>
                  </li>
                )}
              </ol>
              {request.notes && (
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Notes
                  </p>
                  <p className="mt-1 text-sm whitespace-pre-line">
                    {request.notes}
                  </p>
                </div>
              )}
              {request.cancellationReason && (
                <div className="mt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    Cancellation reason
                  </p>
                  <p className="mt-1 text-sm">
                    {request.cancellationReason}
                  </p>
                  {request.cancelledAt && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Cancelled on {formatDateTime(request.cancelledAt)}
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
            actorName={request.managerName}
            decidedAt={request.managerDecisionAt}
            comment={request.managerComment}
            isActive={isPendingManager}
            decision={
              request.managerDecisionAt
                ? request.status === "pending_ops" ||
                  request.status === "approved" ||
                  request.status === "dispatched" ||
                  request.status === "completed"
                  ? "approved"
                  : "rejected"
                : "pending"
            }
            canAct={
              request.canUpdate &&
              isPendingManager &&
              request.currentUserIsManager
            }
            onApprove={() =>
              setDecision({ step: "manager", verdict: "approved" })
            }
            onReject={() =>
              setDecision({ step: "manager", verdict: "rejected" })
            }
          />
          <ApprovalStep
            step={2}
            title="Ops / General Affairs"
            actorName={request.opsName}
            decidedAt={request.opsDecisionAt}
            comment={request.opsComment}
            isActive={isPendingOps}
            decision={
              request.opsDecisionAt
                ? request.status === "approved" ||
                  request.status === "dispatched" ||
                  request.status === "completed"
                  ? "approved"
                  : "rejected"
                : "pending"
            }
            canAct={
              request.canUpdate && isPendingOps && request.currentUserIsOps
            }
            onApprove={() =>
              setDecision({ step: "ops", verdict: "approved" })
            }
            onReject={() =>
              setDecision({ step: "ops", verdict: "rejected" })
            }
          />
        </TabsContent>

        <TabsContent value="dispatch" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Car aria-hidden="true" className="size-4" />
                Dispatch
              </CardTitle>
              <CardDescription>
                {isApproved
                  ? "Request is approved. Assign a car and driver to dispatch."
                  : isDispatched || request.status === "completed"
                    ? "Request has been dispatched."
                    : "Dispatch is available once the request is approved."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {request.assignedCarPlate ? (
                <>
                  <Row label="Car" value={`${request.assignedCarPlate} — ${request.assignedCarName ?? ""}`} />
                  <Row
                    label="Driver"
                    value={request.assignedDriverName ?? "Self-drive"}
                  />
                  {request.dispatchedAt && (
                    <Row
                      label="Dispatched at"
                      value={formatDateTime(request.dispatchedAt)}
                    />
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No assignment yet.
                </p>
              )}
              {request.completedAt && (
                <>
                  <Row
                    label="Completed at"
                    value={formatDateTime(request.completedAt)}
                  />
                  {request.completionNotes && (
                    <div>
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Completion notes
                      </p>
                      <p className="mt-1 text-sm whitespace-pre-line">
                        {request.completionNotes}
                      </p>
                    </div>
                  )}
                </>
              )}
              {request.canUpdate &&
                (isApproved || isDispatched) &&
                request.currentUserIsOps && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {isApproved && (
                    <Button onClick={() => setDispatchOpen(true)}>
                      <Car aria-hidden="true" className="size-4" />
                      Dispatch
                    </Button>
                  )}
                  {isDispatched && (
                    <Button onClick={() => setCompleteOpen(true)}>
                      <CheckCircle2 aria-hidden="true" className="size-4" />
                      Mark completed
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
          {request.canUpdate && isPendingOps && request.currentUserIsOps && (
            <Card>
              <CardContent className="flex items-center gap-2 pt-4 text-sm text-muted-foreground">
                <UserCog aria-hidden="true" className="size-4" />
                Approve first, then assign a car and driver.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit trail</CardTitle>
              <CardDescription>
                Every change to this request is recorded.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Row label="Created" value={formatDateTime(request.createdAt)} />
              <Row
                label="Last updated"
                value={formatDateTime(request.updatedAt)}
              />
              {request.managerDecisionAt && (
                <Row
                  label="Manager decision"
                  value={`${request.managerName ?? "—"} on ${formatDateTime(request.managerDecisionAt)}`}
                />
              )}
              {request.opsDecisionAt && (
                <Row
                  label="Ops decision"
                  value={`${request.opsName ?? "—"} on ${formatDateTime(request.opsDecisionAt)}`}
                />
              )}
              {request.dispatchedAt && (
                <Row
                  label="Dispatched"
                  value={formatDateTime(request.dispatchedAt)}
                />
              )}
              {request.completedAt && (
                <Row
                  label="Completed"
                  value={formatDateTime(request.completedAt)}
                />
              )}
              <div className="pt-2">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/dashboard/audit-logs?entity=carpool_request&q=${encodeURIComponent(request.id)}`}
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
        <CarpoolDecisionDialog
          requestId={request.id}
          step={decision.step}
          decision={decision.verdict}
          summary={summary}
          open
          onOpenChange={(open) => {
            if (!open) setDecision(null);
          }}
        />
      )}
      {dispatchOpen && (
        <CarpoolDispatchDialog
          requestId={request.id}
          mode={request.mode}
          cars={request.availableCars}
          drivers={request.availableDrivers}
          open
          onOpenChange={setDispatchOpen}
        />
      )}
      {completeOpen && (
        <CarpoolCompleteDialog
          requestId={request.id}
          open
          onOpenChange={setCompleteOpen}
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
                  <Check aria-hidden="true" className="size-3.5" /> Approved by{" "}
                  {actorName ?? "—"} on {formatDateTime(decidedAt)}
                </span>
              )}
              {decidedAt && decision === "rejected" && (
                <span className="inline-flex items-center gap-1 text-destructive">
                  <X aria-hidden="true" className="size-3.5" /> Rejected by{" "}
                  {actorName ?? "—"} on {formatDateTime(decidedAt)}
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
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <div className="mt-1 text-sm">
        {children ?? <span className="text-foreground">{value}</span>}
      </div>
    </div>
  );
}
