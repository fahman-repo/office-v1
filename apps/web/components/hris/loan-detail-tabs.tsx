"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Clock, X, CheckCheck } from "lucide-react";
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
import {
  LOAN_STATUS_LABELS,
  LOAN_STATUS_VARIANTS,
  LOAN_PAYMENT_STATUS_LABELS,
  LOAN_PAYMENT_STATUS_VARIANTS,
} from "@/lib/loans/labels";
import { LoanDecisionDialog } from "@/components/hris/loan-decision-dialog";
import { LoanMarkPaidDialog } from "@/components/hris/loan-mark-paid-dialog";

export type LoanPaymentDetail = {
  id: string;
  loanId: string;
  employeeId: string;
  installmentNo: number;
  amount: number;
  currency: string;
  status: string;
  paidAt: Date | string | null;
  paidBy: string | null;
  paymentReference: string | null;
  notes: string | null;
};

export type LoanDetail = {
  id: string;
  employeeId: string;
  purpose: string;
  notes: string | null;
  principalAmount: number;
  annualInterestRate: number;
  termMonths: number;
  installmentAmount: number;
  disbursementDate: Date | string | null;
  currency: string;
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
  paidCount: number;
  totalPaid: number;
  currentUserIsManager: boolean;
  currentUserIsHr: boolean;
};

const REPAYMENTS_TAB = "repayments";

function employeeName(t: LoanDetail): string {
  if (t.employeeFirstName && t.employeeLastName) {
    return `${t.employeeFirstName} ${t.employeeLastName}`;
  }
  return "—";
}

export function LoanDetailTabs({
  loan,
  payments,
}: {
  loan: LoanDetail;
  payments: LoanPaymentDetail[];
}) {
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const defaultTab =
    requestedTab === REPAYMENTS_TAB && loan.status === "approved"
      ? REPAYMENTS_TAB
      : "overview";

  const isApproved = loan.status === "approved";
  const isPendingManager = loan.status === "pending_manager";
  const isPendingHr = loan.status === "pending_hr";

  const [decision, setDecision] = React.useState<null | {
    step: "manager" | "hr";
    verdict: "approved" | "rejected";
  }>(null);

  const [markPaid, setMarkPaid] = React.useState<null | LoanPaymentDetail>(
    null,
  );

  return (
    <>
      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="repayments">Repayments</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Loan</CardTitle>
              <CardDescription>
                Created {formatDateTime(loan.createdAt)} for {employeeName(loan)}.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Row label="Employee" value={employeeName(loan)} />
              <Row label="Status">
                <Badge
                  variant={LOAN_STATUS_VARIANTS[loan.status] ?? "secondary"}
                  className="capitalize"
                >
                  {LOAN_STATUS_LABELS[loan.status] ?? loan.status}
                </Badge>
              </Row>
              <Row label="Purpose" value={loan.purpose} />
              <Row label="Principal" value={formatCurrency(loan.principalAmount, loan.currency)} />
              <Row label="Annual interest" value={`${loan.annualInterestRate}%`} />
              <Row label="Term" value={`${loan.termMonths} months`} />
              <Row label="Monthly installment" value={formatCurrency(loan.installmentAmount, loan.currency)} />
              <Row label="Disbursement" value={loan.disbursementDate ? formatDate(loan.disbursementDate) : "Not yet disbursed"} />
              <Row label="Balance" value={formatCurrency(Math.max(0, loan.principalAmount - loan.totalPaid), loan.currency)} />
            </CardContent>
          </Card>
          {loan.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-line">{loan.notes}</p>
              </CardContent>
            </Card>
          )}
          {loan.cancellationReason && (
            <Card>
              <CardHeader>
                <CardTitle>Cancellation</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-line">
                  {loan.cancellationReason}
                </p>
                {loan.cancelledAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Cancelled on {formatDateTime(loan.cancelledAt)}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="repayments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Installment schedule</CardTitle>
              <CardDescription>
                {payments.filter((p) => p.status === "paid").length} of {payments.length} installments paid.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-2">#</th>
                      <th className="px-4 py-2">Amount</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2">Paid at</th>
                      <th className="px-4 py-2">Reference</th>
                      <th className="px-4 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => {
                      const payable =
                        isApproved && p.status !== "paid" && loan.currentUserIsHr;
                      return (
                        <tr
                          key={p.id}
                          className="border-b last:border-0"
                        >
                          <td className="px-4 py-2">#{p.installmentNo}</td>
                          <td className="px-4 py-2 font-medium">
                            {formatCurrency(p.amount, p.currency)}
                          </td>
                          <td className="px-4 py-2">
                            <Badge
                              variant={LOAN_PAYMENT_STATUS_VARIANTS[p.status] ?? "outline"}
                              className="capitalize"
                            >
                              {LOAN_PAYMENT_STATUS_LABELS[p.status] ?? p.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {p.paidAt ? formatDate(p.paidAt) : "—"}
                          </td>
                          <td className="px-4 py-2 text-muted-foreground">
                            {p.paymentReference ?? "—"}
                          </td>
                          <td className="px-4 py-2 text-right">
                            {payable ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setMarkPaid(p)}
                              >
                                <CheckCheck aria-hidden="true" className="size-3.5" />
                                Mark paid
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="space-y-4">
          <ApprovalStep
            step={1}
            title="Direct manager"
            actorName={loan.managerName}
            decidedAt={loan.managerDecisionAt}
            comment={loan.managerComment}
            isActive={isPendingManager}
            decision={
              loan.managerDecisionAt
                ? loan.status === "rejected" || loan.status === "cancelled"
                  ? loan.status === "rejected"
                    ? "rejected"
                    : "pending"
                  : "approved"
                : "pending"
            }
            canAct={isPendingManager && loan.currentUserIsManager}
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
            actorName={loan.hrName}
            decidedAt={loan.hrDecisionAt}
            comment={loan.hrComment}
            isActive={isPendingHr}
            decision={
              loan.hrDecisionAt
                ? loan.status === "approved" || loan.status === "completed"
                  ? "approved"
                  : loan.status === "rejected"
                    ? "rejected"
                    : "pending"
                : "pending"
            }
            canAct={isPendingHr && loan.currentUserIsHr}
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
                Every change to this loan is recorded. View the full history in
                the audit log filtered to this loan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Row label="Created" value={formatDateTime(loan.createdAt)} />
              <Row label="Last updated" value={formatDateTime(loan.updatedAt)} />
              {loan.managerDecisionAt && (
                <Row
                  label="Manager decision"
                  value={`${loan.managerName ?? "—"} on ${formatDateTime(loan.managerDecisionAt)}`}
                />
              )}
              {loan.hrDecisionAt && (
                <Row
                  label="HR decision"
                  value={`${loan.hrName ?? "—"} on ${formatDateTime(loan.hrDecisionAt)}`}
                />
              )}
              <div className="pt-2">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/dashboard/audit-logs?entity=employee_loan&q=${encodeURIComponent(loan.id)}`}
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
        <LoanDecisionDialog
          loanId={loan.id}
          step={decision.step}
          decision={decision.verdict}
          purpose={loan.purpose}
          open
          onOpenChange={(open) => {
            if (!open) setDecision(null);
          }}
        />
      )}

      {markPaid && (
        <LoanMarkPaidDialog
          loanId={loan.id}
          installmentId={markPaid.id}
          installmentNo={markPaid.installmentNo}
          amount={markPaid.amount}
          currency={markPaid.currency}
          open
          onOpenChange={(open) => {
            if (!open) setMarkPaid(null);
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