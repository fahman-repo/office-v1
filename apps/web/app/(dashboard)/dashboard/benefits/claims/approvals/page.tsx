import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql, inArray, and } from "drizzle-orm";
import { Clock, Hourglass, CheckCheck } from "lucide-react";
import { db, schema } from "@/lib/db";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";
import { getCurrentUser } from "@/lib/session";
import { isAdmin, isHrActor } from "@/lib/benefits/permissions";
import { formatCurrency, formatRelativeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Claims approvals",
  description:
    "Matrix approval inbox — manager and HR queues for benefit claims.",
};

type InboxRow = {
  id: string;
  employeeName: string;
  planName: string;
  tierName: string;
  providerName: string;
  amount: number;
  currency: string;
  status: string;
  submittedAt: string;
};

const statusVariant: Record<string, "warning" | "info" | "success" | "destructive" | "secondary"> = {
  pending_manager: "warning",
  pending_hr: "info",
  approved: "success",
  paid: "success",
  rejected: "destructive",
  cancelled: "secondary",
  draft: "secondary",
};

const statusLabel: Record<string, string> = {
  pending_manager: "Pending manager",
  pending_hr: "Pending HR",
  approved: "Approved",
  paid: "Paid",
  rejected: "Rejected",
  cancelled: "Cancelled",
  draft: "Draft",
};

export default async function ClaimsApprovalsPage() {
  const actor = await getCurrentUser();
  const admin = isAdmin(actor);
  const hr = await isHrActor(actor);

  // Manager scope: claims awaiting manager decision for direct reports.
  const reportIds = actor
    ? (
        await db
          .select({ id: schema.employees.id })
          .from(schema.employees)
          .where(eq(schema.employees.managerId, actor.id))
      ).map((r) => r.id)
    : [];
  const managerScope = admin
    ? "all"
    : reportIds.length > 0
      ? reportIds
      : "__none__";

  const baseSelect = {
    id: schema.benefitClaims.id,
    status: schema.benefitClaims.status,
    providerName: schema.benefitClaims.providerName,
    amount: schema.benefitClaims.amount,
    currency: schema.benefitClaims.currency,
    createdAt: schema.benefitClaims.createdAt,
    employeeFirstName: schema.employees.firstName,
    employeeLastName: schema.employees.lastName,
    planName: schema.benefitPlans.name,
    tierName: schema.benefitPlanTiers.name,
  };

  const managerItems = await db
    .select(baseSelect)
    .from(schema.benefitClaims)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.benefitClaims.employeeId),
    )
    .leftJoin(
      schema.benefitEnrollments,
      eq(schema.benefitEnrollments.id, schema.benefitClaims.enrollmentId),
    )
    .leftJoin(
      schema.benefitPlans,
      eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
    )
    .leftJoin(
      schema.benefitPlanTiers,
      eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
    )
    .where(
      and(
        eq(schema.benefitClaims.status, "pending_manager"),
        managerScope === "all"
          ? undefined
          : managerScope === "__none__"
            ? eq(schema.benefitClaims.employeeId, "__none__")
            : inArray(schema.benefitClaims.employeeId, managerScope),
      ),
    )
    .orderBy(desc(schema.benefitClaims.createdAt))
    .limit(100);

  const hrItems =
    hr || admin
      ? await db
          .select(baseSelect)
          .from(schema.benefitClaims)
          .leftJoin(
            schema.employees,
            eq(schema.employees.id, schema.benefitClaims.employeeId),
          )
          .leftJoin(
            schema.benefitEnrollments,
            eq(schema.benefitEnrollments.id, schema.benefitClaims.enrollmentId),
          )
          .leftJoin(
            schema.benefitPlans,
            eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
          )
          .leftJoin(
            schema.benefitPlanTiers,
            eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
          )
          .where(eq(schema.benefitClaims.status, "pending_hr"))
          .orderBy(desc(schema.benefitClaims.createdAt))
          .limit(100)
      : [];

  const approvedItems =
    hr || admin
      ? await db
          .select(baseSelect)
          .from(schema.benefitClaims)
          .leftJoin(
            schema.employees,
            eq(schema.employees.id, schema.benefitClaims.employeeId),
          )
          .leftJoin(
            schema.benefitEnrollments,
            eq(schema.benefitEnrollments.id, schema.benefitClaims.enrollmentId),
          )
          .leftJoin(
            schema.benefitPlans,
            eq(schema.benefitPlans.id, schema.benefitEnrollments.planId),
          )
          .leftJoin(
            schema.benefitPlanTiers,
            eq(schema.benefitPlanTiers.id, schema.benefitEnrollments.tierId),
          )
          .where(eq(schema.benefitClaims.status, "approved"))
          .orderBy(desc(schema.benefitClaims.createdAt))
          .limit(100)
      : [];

  function toRow(r: typeof managerItems[number]): InboxRow {
    return {
      id: r.id,
      employeeName: `${r.employeeFirstName ?? ""} ${r.employeeLastName ?? ""}`.trim(),
      planName: r.planName ?? "—",
      tierName: r.tierName ?? "—",
      providerName: r.providerName,
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      submittedAt: r.createdAt.toISOString(),
    };
  }

  const managerRows = managerItems.map(toRow);
  const hrRows = hrItems.map(toRow);
  const approvedRows = approvedItems.map(toRow);

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Claims approvals
        </h1>
        <p className="text-sm text-muted-foreground">
          {admin
            ? "Admin view — every claim, every stage."
            : hr
              ? "HR view — claims awaiting HR sign-off, plus approved claims ready to be paid."
              : "Manager view — claims from your direct reports awaiting your decision."}
        </p>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-3">
        <StatCard
          title="Awaiting manager"
          value={String(managerItems.length)}
          description="Direct reports"
          icon={Clock}
        />
        <StatCard
          title="Awaiting HR"
          value={String(hrItems.length)}
          description="Final sign-off"
          icon={Hourglass}
        />
        <StatCard
          title="Approved · ready to pay"
          value={String(approvedItems.length)}
          description="Settle next"
          icon={CheckCheck}
        />
      </div>

      <Tabs defaultValue="manager" className="w-full">
        <TabsList>
          <TabsTrigger value="manager">Pending as manager</TabsTrigger>
          {(hr || admin) && (
            <TabsTrigger value="hr">Pending as HR</TabsTrigger>
          )}
          {(hr || admin) && (
            <TabsTrigger value="approved">Approved · ready to pay</TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="manager" className="space-y-3">
          <InboxTable
            rows={managerRows}
            empty="Nothing waiting on you as a manager."
          />
        </TabsContent>
        {(hr || admin) && (
          <TabsContent value="hr" className="space-y-3">
            <InboxTable rows={hrRows} empty="Nothing waiting on HR." />
          </TabsContent>
        )}
        {(hr || admin) && (
          <TabsContent value="approved" className="space-y-3">
            <InboxTable
              rows={approvedRows}
              empty="No approved claims pending payment."
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function InboxTable({ rows, empty }: { rows: InboxRow[]; empty: string }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }
  return (
    <div className="rounded-md border">
      <ul className="divide-y">
        {rows.map((r) => (
          <li
            key={r.id}
            className="flex items-center justify-between gap-4 p-3"
          >
            <div className="min-w-0 flex-1">
              <Link
                href={`/dashboard/benefits/claims/${r.id}`}
                className="flex flex-col font-medium hover:underline"
              >
                <span>
                  {r.providerName} · {r.employeeName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {r.planName} — {r.tierName} ·{" "}
                  {formatCurrency(r.amount, r.currency)}
                </span>
              </Link>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Badge
                variant={statusVariant[r.status] ?? "secondary"}
                className="capitalize"
              >
                {statusLabel[r.status] ?? r.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatRelativeTime(r.submittedAt)}
              </span>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/dashboard/benefits/claims/${r.id}`}>
                  Open
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
