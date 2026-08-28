import type { Metadata } from "next";
import { desc, eq, and, inArray } from "drizzle-orm";
import {
  CalendarRange,
  ClipboardList,
  Clock,
  CheckCheck,
  X,
} from "lucide-react";
import { Plus } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  permitColumns,
  type PermitRow,
} from "@/components/time-off/permit-columns";
import {
  leaveColumns,
  type LeaveRow,
} from "@/components/time-off/leave-columns";
import { PermitForm } from "@/components/time-off/permit-form";
import { LeaveForm } from "@/components/time-off/leave-form";
import { countRequestsByStatus } from "@/lib/time-off/leave-queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Time Off",
  description: "My permits, leave, and balance.",
};

export default async function MyTimeOffPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const me = await getCurrentEmployee(actor);
  const perms = await resolveCrudPermissions(actor, "time_off");

  // Admin is not linked to an employee row by default; we still want them
  // to see the page with a friendly empty state.
  const employeeId = me?.id ?? null;

  const year = new Date().getFullYear();

  const [permitRows, leaveRows, balance, pendingMgr, pendingHr, approvedMonth, rejectedMonth] = await Promise.all([
    employeeId
      ? db
          .select({
            id: schema.permitRequests.id,
            employeeId: schema.permitRequests.employeeId,
            employeeName: schema.employees.firstName,
            permitDate: schema.permitRequests.permitDate,
            type: schema.permitRequests.type,
            reason: schema.permitRequests.reason,
            startMinutes: schema.permitRequests.startMinutes,
            endMinutes: schema.permitRequests.endMinutes,
            status: schema.permitRequests.status,
            createdAt: schema.permitRequests.createdAt,
          })
          .from(schema.permitRequests)
          .innerJoin(schema.employees, eq(schema.employees.id, schema.permitRequests.employeeId))
          .where(eq(schema.permitRequests.employeeId, employeeId))
          .orderBy(desc(schema.permitRequests.createdAt))
      : Promise.resolve([] as never[]),
    employeeId
      ? db
          .select({
            id: schema.leaveRequests.id,
            employeeId: schema.leaveRequests.employeeId,
            employeeName: schema.employees.firstName,
            leaveType: schema.leaveRequests.leaveType,
            startDate: schema.leaveRequests.startDate,
            endDate: schema.leaveRequests.endDate,
            days: schema.leaveRequests.days,
            reason: schema.leaveRequests.reason,
            status: schema.leaveRequests.status,
            createdAt: schema.leaveRequests.createdAt,
          })
          .from(schema.leaveRequests)
          .innerJoin(schema.employees, eq(schema.employees.id, schema.leaveRequests.employeeId))
          .where(eq(schema.leaveRequests.employeeId, employeeId))
          .orderBy(desc(schema.leaveRequests.createdAt))
      : Promise.resolve([] as never[]),
    employeeId
      ? db
          .select()
          .from(schema.leaveBalances)
          .where(
            and(
              eq(schema.leaveBalances.employeeId, employeeId),
              eq(schema.leaveBalances.year, year),
              eq(schema.leaveBalances.leaveType, "annual"),
            ),
          )
          .get()
      : Promise.resolve(undefined),
    employeeId
      ? countRequestsByStatus([employeeId], ["pending_manager"])
      : Promise.resolve(0),
    employeeId
      ? countRequestsByStatus([employeeId], ["pending_hr"])
      : Promise.resolve(0),
    employeeId
      ? countRequestsByStatus(
          [employeeId],
          ["approved"],
        )
      : Promise.resolve(0),
    employeeId
      ? countRequestsByStatus(
          [employeeId],
          ["rejected"],
        )
      : Promise.resolve(0),
  ]);

  const permits: PermitRow[] = permitRows.map((p) => ({
    id: p.id,
    employeeId: p.employeeId,
    employeeName: p.employeeName,
    permitDate: p.permitDate,
    type: p.type,
    reason: p.reason,
    startMinutes: p.startMinutes,
    endMinutes: p.endMinutes,
    status: p.status,
    createdAt: p.createdAt,
    href: `/dashboard/time-off/approvals/${p.id}?kind=permit`,
  }));

  const leaves: LeaveRow[] = leaveRows.map((l) => ({
    id: l.id,
    employeeId: l.employeeId,
    employeeName: l.employeeName,
    leaveType: l.leaveType,
    startDate: l.startDate,
    endDate: l.endDate,
    days: l.days,
    reason: l.reason,
    status: l.status,
    createdAt: l.createdAt,
    href: `/dashboard/time-off/approvals/${l.id}?kind=leave`,
  }));

  const remaining = balance
    ? {
        leaveType: "annual",
        remainingDays: balance.quotaDays - balance.usedDays,
        quotaDays: balance.quotaDays,
        usedDays: balance.usedDays,
      }
    : null;

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Time Off
          </h1>
          <p className="text-sm text-muted-foreground">
            File a permit, request leave, and track your approvals.
          </p>
        </div>
        <div className="flex gap-2">
          {perms.canCreate && (
            <>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline">
                    <Plus aria-hidden="true" className="size-4" />
                    New permit
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>New permit</SheetTitle>
                    <SheetDescription>
                      Short absences go to your direct manager first.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-4">
                    <PermitForm />
                  </div>
                </SheetContent>
              </Sheet>
              <Sheet>
                <SheetTrigger asChild>
                  <Button>
                    <CalendarRange aria-hidden="true" className="size-4" />
                    Request leave
                  </Button>
                </SheetTrigger>
                <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Request leave</SheetTitle>
                    <SheetDescription>
                      Multi-day time-off. Manager and HR both sign off.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-4">
                    <LeaveForm remaining={remaining} />
                  </div>
                </SheetContent>
              </Sheet>
            </>
          )}
        </div>
      </div>

      {!employeeId && (
        <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          {isAdmin(actor)
            ? "You're signed in as the hardcoded admin. Link this account to an employee to file requests, or impersonate one in your dev environment."
            : "No employee profile is linked to your account yet."}
        </div>
      )}

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Pending manager"
          value={String(pendingMgr)}
          description="Waiting on your direct manager"
          icon={Clock}
        />
        <StatCard
          title="Pending HR"
          value={String(pendingHr)}
          description="Approved by manager, awaiting HR"
          icon={ClipboardList}
        />
        <StatCard
          title="Approved"
          value={String(approvedMonth)}
          description="All time"
          icon={CheckCheck}
        />
        <StatCard
          title="Rejected"
          value={String(rejectedMonth)}
          description="All time"
          icon={X}
        />
      </div>

      <Tabs defaultValue="permits" className="w-full">
        <TabsList>
          <TabsTrigger value="permits">Permits</TabsTrigger>
          <TabsTrigger value="leaves">Leave</TabsTrigger>
        </TabsList>
        <TabsContent value="permits" className="space-y-3">
          <DataTable
            columns={permitColumns}
            data={permits}
            searchKey="employeeName"
            searchPlaceholder="Search permits…"
            caption="All your permit requests, newest first."
            columnLabels={{
              employeeName: "Employee",
              permitDate: "Date",
              type: "Type",
              reason: "Reason",
              status: "Status",
              createdAt: "Submitted",
            }}
            emptyState={{
              title: "No permits yet",
              description: "File a permit to notify your manager.",
            }}
          />
        </TabsContent>
        <TabsContent value="leaves" className="space-y-3">
          <DataTable
            columns={leaveColumns}
            data={leaves}
            searchKey="employeeName"
            searchPlaceholder="Search leave…"
            caption="All your leave requests, newest first."
            columnLabels={{
              employeeName: "Employee",
              period: "Period",
              leaveType: "Type",
              reason: "Reason",
              status: "Status",
              createdAt: "Submitted",
            }}
            emptyState={{
              title: "No leave requests",
              description: "Submit your first leave request above.",
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
