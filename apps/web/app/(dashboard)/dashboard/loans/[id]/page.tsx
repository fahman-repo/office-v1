import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/session";
import { getLoan, getLoanPayments } from "@/lib/loans/queries";
import { LoanDetailTabs } from "@/components/hris/loan-detail-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import {
  LOAN_STATUS_LABELS,
  LOAN_STATUS_VARIANTS,
} from "@/lib/loans/labels";
import { getHrApproverId, isAdmin } from "@/lib/loans/permissions";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const rows = await db
    .select({ purpose: schema.employeeLoans.purpose })
    .from(schema.employeeLoans)
    .where(eq(schema.employeeLoans.id, id))
    .limit(1);
  return {
    title: rows[0]?.purpose ? `Loan — ${rows[0].purpose}` : "Employee loan",
  };
}

export default async function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const loan = await getLoan(id);
  if (!loan) {
    notFound();
  }

  const me = await getCurrentUser();
  const currentUserIsAdmin = isAdmin(me);
  const hrApproverId = await getHrApproverId();
  const currentUserIsHr =
    currentUserIsAdmin ||
    (me?.employeeId != null && me.employeeId === hrApproverId);
  const currentUserIsManager =
    currentUserIsAdmin ||
    (loan.employeeManagerId != null && me?.employeeId === loan.employeeManagerId);

  const payments = await getLoanPayments(id);

  return (
    <div className="enter-up space-y-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/dashboard/loans">
            <ChevronLeft aria-hidden="true" className="size-4" />
            All loans
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            {loan.purpose}
          </h1>
          <p className="text-sm text-muted-foreground">
            For {loan.employeeFirstName} {loan.employeeLastName} ·{" "}
            {loan.employeeEmail}
          </p>
        </div>
        <Badge
          variant={LOAN_STATUS_VARIANTS[loan.status] ?? "secondary"}
          className="capitalize"
        >
          {LOAN_STATUS_LABELS[loan.status] ?? loan.status}
        </Badge>
      </div>

      <LoanDetailTabs
        loan={{
          id: loan.id,
          employeeId: loan.employeeId,
          purpose: loan.purpose,
          notes: loan.notes,
          principalAmount: loan.principalAmount,
          annualInterestRate: loan.annualInterestRate,
          termMonths: loan.termMonths,
          installmentAmount: loan.installmentAmount,
          disbursementDate: loan.disbursementDate,
          currency: loan.currency,
          status: loan.status,
          managerDecisionBy: loan.managerDecisionBy,
          managerDecisionAt: loan.managerDecisionAt,
          managerComment: loan.managerComment,
          hrDecisionBy: loan.hrDecisionBy,
          hrDecisionAt: loan.hrDecisionAt,
          hrComment: loan.hrComment,
          cancelledAt: loan.cancelledAt,
          cancellationReason: loan.cancellationReason,
          createdAt: loan.createdAt,
          updatedAt: loan.updatedAt,
          employeeFirstName: loan.employeeFirstName,
          employeeLastName: loan.employeeLastName,
          employeeEmail: loan.employeeEmail,
          managerName: loan.managerName,
          hrName: loan.hrName,
          paidCount: loan.paidCount,
          totalPaid: loan.totalPaid,
          currentUserIsHr,
          currentUserIsManager,
        }}
        payments={payments.map((p) => ({
          id: p.id,
          loanId: p.loanId,
          employeeId: p.employeeId,
          installmentNo: p.installmentNo,
          amount: p.amount,
          currency: p.currency,
          status: p.status,
          paidAt: p.paidAt,
          paidBy: p.paidBy,
          paymentReference: p.paymentReference,
          notes: p.notes,
        }))}
      />
    </div>
  );
}