"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X, Send, DollarSign, Ban } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { ClaimDecisionDialog } from "./claim-decision-dialog";
import { ClaimPayDialog } from "./claim-pay-dialog";

type ClaimDetail = {
  id: string;
  status: string;
  category: string;
  serviceDate: Date | string;
  providerName: string;
  diagnosisCode: string | null;
  description: string | null;
  amount: number;
  currency: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  planName: string | null;
  planCode: string | null;
  tierName: string | null;
  managerDecisionAt: Date | string | null;
  managerDecisionBy: string | null;
  managerName: string | null;
  managerComment: string | null;
  hrDecisionAt: Date | string | null;
  hrDecisionBy: string | null;
  hrName: string | null;
  hrComment: string | null;
  paidAt: Date | string | null;
  paidByName: string | null;
  paymentReference: string | null;
  cancelledAt: Date | string | null;
  cancellationReason: string | null;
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
  paid: "success",
  cancelled: "secondary",
};

const statusLabel: Record<string, string> = {
  draft: "Draft",
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  rejected: "Rejected",
  paid: "Paid",
  cancelled: "Cancelled",
};

function requesterName(c: ClaimDetail): string {
  if (c.employeeFirstName && c.employeeLastName) {
    return `${c.employeeFirstName} ${c.employeeLastName}`;
  }
  return "—";
}

export function ClaimDetailTabs({ claim }: { claim: ClaimDetail }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [decisionOpen, setDecisionOpen] = React.useState<{
    open: boolean;
    step: "manager" | "hr";
    decision: "approved" | "rejected";
  }>({ open: false, step: "manager", decision: "approved" });
  const [payOpen, setPayOpen] = React.useState(false);

  async function submit() {
    setBusy(true);
    try {
      const res = await fetch(`/api/benefits/claims/${claim.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "submit" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Claim submitted for approval");
      router.refresh();
    } catch (err) {
      toast.error("Could not submit claim", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    const reason = window.prompt("Reason for cancelling this claim?");
    if (!reason) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/benefits/claims/${claim.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Request failed");
      }
      toast.success("Claim cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Could not cancel claim", {
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setBusy(false);
    }
  }

  const status = claim.status;
  const canSubmit = status === "draft";
  const canCancel =
    status !== "paid" && status !== "rejected" && status !== "cancelled";
  const canDecideManager = status === "pending_manager";
  const canDecideHr = status === "pending_hr";
  const canPay = status === "approved";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={statusVariant[status] ?? "secondary"}
          className="capitalize"
        >
          {statusLabel[status] ?? status}
        </Badge>
        {canSubmit ? (
          <Button size="sm" onClick={submit} disabled={busy}>
            <Send aria-hidden="true" className="size-3.5" />
            Submit for approval
          </Button>
        ) : null}
        {canDecideManager ? (
          <>
            <Button
              size="sm"
              onClick={() =>
                setDecisionOpen({
                  open: true,
                  step: "manager",
                  decision: "approved",
                })
              }
              disabled={busy}
            >
              <Check aria-hidden="true" className="size-3.5" />
              Approve (manager)
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                setDecisionOpen({
                  open: true,
                  step: "manager",
                  decision: "rejected",
                })
              }
              disabled={busy}
            >
              <X aria-hidden="true" className="size-3.5" />
              Reject (manager)
            </Button>
          </>
        ) : null}
        {canDecideHr ? (
          <>
            <Button
              size="sm"
              onClick={() =>
                setDecisionOpen({
                  open: true,
                  step: "hr",
                  decision: "approved",
                })
              }
              disabled={busy}
            >
              <Check aria-hidden="true" className="size-3.5" />
              Approve (HR)
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() =>
                setDecisionOpen({
                  open: true,
                  step: "hr",
                  decision: "rejected",
                })
              }
              disabled={busy}
            >
              <X aria-hidden="true" className="size-3.5" />
              Reject (HR)
            </Button>
          </>
        ) : null}
        {canPay ? (
          <Button size="sm" onClick={() => setPayOpen(true)} disabled={busy}>
            <DollarSign aria-hidden="true" className="size-3.5" />
            Mark as paid
          </Button>
        ) : null}
        {canCancel ? (
          <Button size="sm" variant="outline" onClick={cancel} disabled={busy}>
            <Ban aria-hidden="true" className="size-3.5" />
            Cancel
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="history">Decision history</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="space-y-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Service details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <div className="text-muted-foreground">Employee</div>
                <div className="font-medium">{requesterName(claim)}</div>
                <div className="text-xs text-muted-foreground">
                  {claim.employeeEmail}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Plan / tier</div>
                <div className="font-medium">
                  {claim.planName ?? "—"} — {claim.tierName ?? "—"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {claim.planCode ?? "—"}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Provider</div>
                <div className="font-medium">{claim.providerName}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Service date</div>
                <div className="font-medium">{formatDate(claim.serviceDate)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Category</div>
                <div className="font-medium capitalize">{claim.category}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Amount</div>
                <div className="text-lg font-semibold">
                  {formatCurrency(claim.amount, claim.currency)}
                </div>
              </div>
              {claim.diagnosisCode ? (
                <div>
                  <div className="text-muted-foreground">Diagnosis code</div>
                  <div className="font-medium">{claim.diagnosisCode}</div>
                </div>
              ) : null}
              {claim.description ? (
                <div className="sm:col-span-2">
                  <div className="text-muted-foreground">Description</div>
                  <div>{claim.description}</div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="history" className="space-y-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Decision history</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="text-muted-foreground">Created</div>
                <div className="font-medium">{formatDateTime(claim.createdAt)}</div>
              </div>
              {claim.managerDecisionAt ? (
                <div>
                  <div className="text-muted-foreground">Manager decision</div>
                  <div className="font-medium">
                    {claim.managerName ?? "—"} · {formatDateTime(claim.managerDecisionAt)}
                  </div>
                  {claim.managerComment ? (
                    <div className="text-muted-foreground">{claim.managerComment}</div>
                  ) : null}
                </div>
              ) : null}
              {claim.hrDecisionAt ? (
                <div>
                  <div className="text-muted-foreground">HR decision</div>
                  <div className="font-medium">
                    {claim.hrName ?? "—"} · {formatDateTime(claim.hrDecisionAt)}
                  </div>
                  {claim.hrComment ? (
                    <div className="text-muted-foreground">{claim.hrComment}</div>
                  ) : null}
                </div>
              ) : null}
              {claim.paidAt ? (
                <div>
                  <div className="text-muted-foreground">Paid</div>
                  <div className="font-medium">
                    {claim.paidByName ?? "—"} · {formatDateTime(claim.paidAt)}
                  </div>
                  {claim.paymentReference ? (
                    <div className="text-muted-foreground">
                      Reference {claim.paymentReference}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {claim.cancelledAt ? (
                <div>
                  <div className="text-muted-foreground">Cancelled</div>
                  <div className="font-medium">
                    {formatDateTime(claim.cancelledAt)}
                  </div>
                  {claim.cancellationReason ? (
                    <div className="text-muted-foreground">
                      {claim.cancellationReason}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ClaimDecisionDialog
        claimId={claim.id}
        step={decisionOpen.step}
        decision={decisionOpen.decision}
        providerName={claim.providerName}
        open={decisionOpen.open}
        onOpenChange={(o) => setDecisionOpen((prev) => ({ ...prev, open: o }))}
        onDecided={() => router.refresh()}
      />
      <ClaimPayDialog
        claimId={claim.id}
        providerName={claim.providerName}
        amount={claim.amount}
        currency={claim.currency}
        open={payOpen}
        onOpenChange={setPayOpen}
        onPaid={() => router.refresh()}
      />
    </div>
  );
}
