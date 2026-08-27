import type { Metadata } from "next";
import { Plus, Landmark, Clock, CheckCircle2, TrendingUp } from "lucide-react";
import { db, schema } from "@/lib/db";
import { sql } from "drizzle-orm";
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
  loanColumns,
  type EmployeeLoanRow,
} from "@/components/data-table/columns/loan-columns";
import { LoanForm } from "@/components/hris/loan-form";
import { listLoans } from "@/lib/loans/queries";
import { getCurrentUser } from "@/lib/session";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Loans",
  description:
    "Create, review, and approve employee loans. Two-step approval through direct manager and HR ops, repaid via monthly installments.",
};

export default async function LoansPage() {
  const actor = await getCurrentUser();
  const [loans, employees] = await Promise.all([
    listLoans({}, actor),
    db
      .select({
        id: schema.employees.id,
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        email: schema.employees.email,
      })
      .from(schema.employees)
      .where(sql`${schema.employees.status} = 'active'`)
      .orderBy(schema.employees.firstName),
  ]);

  const [totals] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      pending: sql<number>`SUM(CASE WHEN status IN ('pending_manager', 'pending_hr') THEN 1 ELSE 0 END)`,
      outstanding: sql<number>`COALESCE(SUM(CASE WHEN status IN ('approved') THEN principal_amount ELSE 0 END), 0)`,
      completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
    })
    .from(schema.employeeLoans);

  const counts = totals ?? { total: 0, pending: 0, outstanding: 0, completed: 0 };

  const data: EmployeeLoanRow[] = loans.map((r) => ({ ...r }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Loans
          </h1>
          <p className="text-sm text-muted-foreground">
            Create and approve employee loans. Direct manager first, then HR ops. Repaid via monthly installments.
          </p>
        </div>
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus aria-hidden="true" className="size-4" />
              New loan
            </Button>
          </SheetTrigger>
          <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
            <SheetHeader>
              <SheetTitle>New employee loan</SheetTitle>
              <SheetDescription>
                Create the loan for an employee. It is submitted immediately for
                their direct manager, then HR ops, before installments start.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4">
              <LoanForm
                employeeOptions={employees.map((e) => ({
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
          title="Total loans"
          value={String(counts.total ?? 0)}
          description="All time, any status"
          icon={Landmark}
        />
        <StatCard
          title="Pending approval"
          value={String(counts.pending ?? 0)}
          description="Awaiting manager or HR"
          icon={Clock}
        />
        <StatCard
          title="Outstanding"
          value={formatCurrency(counts.outstanding ?? 0)}
          description="Principal on approved loans"
          icon={TrendingUp}
        />
        <StatCard
          title="Completed"
          value={String(counts.completed ?? 0)}
          description="Fully repaid loans"
          icon={CheckCircle2}
        />
      </div>

      <DataTable
        columns={loanColumns}
        data={data}
        searchKey="purpose"
        searchPlaceholder="Search by purpose or employee…"
        caption="Employee loans with principal, balance, installment and approval status."
        columnLabels={{
          employee: "Employee",
          purpose: "Purpose",
          principalAmount: "Principal",
          balance: "Balance",
          installmentAmount: "Installment",
          status: "Status",
          managerName: "Manager",
          actions: "Actions",
        }}
        emptyState={{
          title: "No loans yet",
          description: "Create the first employee loan to see it appear here.",
        }}
      />
    </div>
  );
}