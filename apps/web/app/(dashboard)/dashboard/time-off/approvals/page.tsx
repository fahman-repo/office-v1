import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { CheckCheck, Clock, Hourglass } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import {
  isAdmin,
  getActorIsHr,
} from "@/lib/time-off/permissions";
import { listInboxItems } from "@/lib/time-off/leave-queries";
import { StatCard } from "@/components/dashboard/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Approvals",
  description: "Permits and leave waiting on you, plus recent decisions.",
};

type InboxRow = {
  id: string;
  href: string;
  title: string;
  kind: "permit" | "leave";
  status: string;
  employeeName: string;
  summary: string;
  submittedAt: string;
};

export default async function ApprovalsPage() {
  const actor = await getCurrentUser();
  const me = await getCurrentEmployee(actor);
  const admin = isAdmin(actor);
  const isHr = await getActorIsHr(actor);

  const managedIds = me
    ? (
        await db
          .select({ id: schema.employees.id })
          .from(schema.employees)
          .where(eq(schema.employees.managerId, me.id))
      ).map((r) => r.id)
    : [];
  // Admin sees all reports; manager sees only direct reports; HR sees all.
  const scope = admin ? null : managedIds;

  const [managerItems, hrItems, decidedItems, openHr] = await Promise.all([
    listInboxItems({
      employeeIds: scope,
      statuses: ["pending_manager"],
      hrView: false,
    }),
    listInboxItems({
      employeeIds: null,
      statuses: ["pending_hr"],
      hrView: true,
    }),
    listInboxItems({
      employeeIds: scope,
      statuses: ["approved", "rejected", "cancelled"],
      hrView: false,
    }),
    isHr || admin
      ? listInboxItems({
          employeeIds: null,
          statuses: ["pending_hr"],
          hrView: true,
        })
      : Promise.resolve([]),
  ]);

  const rowsFrom = (items: typeof managerItems): InboxRow[] =>
    items.map((i) => ({
      id: i.id,
      href: `/dashboard/time-off/approvals/${i.id}?kind=${i.kind}`,
      title: `${i.kind === "permit" ? "Permit" : "Leave"} · ${i.employeeName}`,
      kind: i.kind,
      status: i.status,
      employeeName: i.employeeName,
      summary: `${i.startLabel}${i.endLabel !== i.startLabel ? " – " + i.endLabel : ""} · ${i.summary}`,
      submittedAt: i.createdAt.toISOString(),
    }));

  const managerRows = rowsFrom(managerItems);
  const hrRows = rowsFrom(hrItems);
  const decidedRows = rowsFrom(decidedItems);

  return (
    <div className="enter-up space-y-4">
      <div>
        <h1
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight focus:outline-none"
        >
          Approvals
        </h1>
        <p className="text-sm text-muted-foreground">
          {admin
            ? "Admin view — every request, every stage."
            : isHr
              ? "HR view — review requests already approved by the direct manager."
              : "Manager view — review requests from your direct reports."}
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
          value={String(openHr.length)}
          description="Final sign-off"
          icon={Hourglass}
        />
        <StatCard
          title="Decided"
          value={String(decidedItems.length)}
          description="All time"
          icon={CheckCheck}
        />
      </div>

      <Tabs defaultValue="manager" className="w-full">
        <TabsList>
          <TabsTrigger value="manager">Pending as manager</TabsTrigger>
          {isHr || admin ? <TabsTrigger value="hr">Pending as HR</TabsTrigger> : null}
          <TabsTrigger value="decided">Decided</TabsTrigger>
        </TabsList>
        <TabsContent value="manager" className="space-y-3">
          <InboxTable rows={managerRows} empty="Nothing waiting on you as a manager." />
        </TabsContent>
        {isHr || admin ? (
          <TabsContent value="hr" className="space-y-3">
            <InboxTable rows={hrRows} empty="Nothing waiting on HR." />
          </TabsContent>
        ) : null}
        <TabsContent value="decided" className="space-y-3">
          <InboxTable rows={decidedRows} empty="No decided requests yet." />
        </TabsContent>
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
            key={`${r.kind}-${r.id}`}
            className="flex items-center justify-between gap-4 p-3"
          >
            <div className="min-w-0">
              <Link
                href={r.href}
                className="flex flex-col font-medium hover:underline"
              >
                <span>{r.title}</span>
                <span className="text-xs text-muted-foreground">{r.summary}</span>
              </Link>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-xs text-muted-foreground">
                {new Date(r.submittedAt).toLocaleString()}
              </span>
              <Button asChild variant="ghost" size="sm">
                <Link href={r.href}>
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
