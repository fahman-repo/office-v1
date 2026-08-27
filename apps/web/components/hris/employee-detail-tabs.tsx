"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate, formatRelativeTime } from "@/lib/format";
import { RequestStatusBadge } from "@/components/time-off/request-status-badge";

type DetailEmployee = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  employeeNumber: string;
  title: string;
  status: string;
  employmentType: string;
  hireDate: Date | string;
  terminationDate: Date | string | null;
  salary: number | null;
  location: string | null;
  departmentName: string | null;
  roleName: string | null;
  roleLevel: number | null;
  managerName: string | null;
  managerId: string | null;
};

type PermitSummary = {
  id: string;
  type: string;
  permitDate: Date | string;
  status: string;
  reason: string | null;
};

type LeaveSummary = {
  id: string;
  leaveType: string;
  startDate: Date | string;
  endDate: Date | string;
  days: number;
  status: string;
};

type AttendanceSummary = {
  id: string;
  workDate: Date | string;
  clockIn: Date | string | null;
  clockOut: Date | string | null;
  workedMinutes: number | null;
};

type BalanceSummary = {
  leaveType: string;
  year: number;
  quotaDays: number;
  usedDays: number;
};

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

const statusVariant: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  active: "success",
  on_leave: "warning",
  suspended: "secondary",
  terminated: "destructive",
};

function employmentLabel(t: string) {
  return t.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function tenureYears(hire: Date | string): string {
  const date = hire instanceof Date ? hire : new Date(hire);
  const months = Math.max(0, Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 30.44)));
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (years === 0) return `${months} months`;
  if (rem === 0) return `${years} ${years === 1 ? "year" : "years"}`;
  return `${years} ${years === 1 ? "year" : "years"}, ${rem} mo`;
}

export function EmployeeDetailTabs({
  employee,
  permits = [],
  leaves = [],
  attendance = [],
  balances = [],
}: {
  employee: DetailEmployee;
  permits?: PermitSummary[];
  leaves?: LeaveSummary[];
  attendance?: AttendanceSummary[];
  balances?: BalanceSummary[];
}) {
  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="employment">Employment</TabsTrigger>
        <TabsTrigger value="time-off">Time off</TabsTrigger>
        <TabsTrigger value="compensation">Compensation</TabsTrigger>
        <TabsTrigger value="documents">Documents</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Row label="Email" value={employee.email} />
            <Row label="Phone" value={employee.phone ?? "—"} />
            <Row label="Location" value={employee.location ?? "—"} />
            <Row label="Status">
              <Badge
                variant={statusVariant[employee.status] ?? "secondary"}
                className="capitalize"
              >
                {employee.status.replace("_", " ")}
              </Badge>
            </Row>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Employment at a glance</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Row label="Hire date" value={formatDate(employee.hireDate)} />
            <Row
              label="Tenure"
              value={`${tenureYears(employee.hireDate)} (${formatRelativeTime(employee.hireDate)})`}
            />
            <Row label="Employment type" value={employmentLabel(employee.employmentType)} />
            {employee.terminationDate && (
              <Row label="Termination date" value={formatDate(employee.terminationDate)} />
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="employment" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Role</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Row label="Title" value={employee.title} />
            <Row label="Department" value={employee.departmentName ?? "—"} />
            <Row
              label="Role"
              value={
                employee.roleName
                  ? `L${employee.roleLevel ?? "?"} · ${employee.roleName}`
                  : "—"
              }
            />
            <Row label="Employee number" value={employee.employeeNumber} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reporting line</CardTitle>
          </CardHeader>
          <CardContent>
            {employee.managerName ? (
              <p className="text-sm">
                Reports to <span className="font-medium">{employee.managerName}</span>
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">No manager assigned.</p>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="time-off" className="space-y-4">
        {balances.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Leave balance ({balances[0]?.year})</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-sm">
                {balances.map((b) => (
                  <li key={`${b.leaveType}-${b.year}`} className="flex justify-between">
                    <span className="capitalize">{b.leaveType}</span>
                    <span className="tabular-nums">
                      {b.usedDays.toFixed(1)} / {b.quotaDays.toFixed(1)} days
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Recent permits</CardTitle>
          </CardHeader>
          <CardContent>
            {permitsList(permits).length === 0 ? (
              <p className="text-sm text-muted-foreground">No permits on record.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {permitsList(permits).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <Link
                      href={`/dashboard/time-off/approvals/${p.id}?kind=permit`}
                      className="hover:underline"
                    >
                      {formatDate(p.permitDate)} · {p.type.replace("_", " ")}
                    </Link>
                    <RequestStatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent leave</CardTitle>
          </CardHeader>
          <CardContent>
            {leavesList(leaves).length === 0 ? (
              <p className="text-sm text-muted-foreground">No leave on record.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {leavesList(leaves).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2">
                    <Link
                      href={`/dashboard/time-off/approvals/${l.id}?kind=leave`}
                      className="hover:underline"
                    >
                      {formatDate(l.startDate)} – {formatDate(l.endDate)} · {l.days} day(s) · {l.leaveType}
                    </Link>
                    <RequestStatusBadge status={l.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent attendance (14d)</CardTitle>
          </CardHeader>
          <CardContent>
            {attendanceList(attendance).length === 0 ? (
              <p className="text-sm text-muted-foreground">No attendance in the last 14 days.</p>
            ) : (
              <ul className="space-y-1 text-sm tabular-nums">
                {attendanceList(attendance).map((a) => (
                  <li key={a.id} className="flex items-center justify-between">
                    <span>{formatDate(a.workDate)}</span>
                    <span className="text-muted-foreground">
                      {formatTime(a.clockIn)} – {formatTime(a.clockOut)} ·{" "}
                      {a.workedMinutes != null
                        ? `${Math.floor(a.workedMinutes / 60)}h ${String(a.workedMinutes % 60).padStart(2, "0")}m`
                        : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="compensation" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Base salary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold tabular-nums">
              {employee.salary != null ? formatCurrency(employee.salary) : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Annualized gross. Tax calculations, benefits, and equity live in the future Payroll module.
            </p>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="documents" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Document storage (contracts, ID, tax forms) is on the roadmap. Nothing uploaded yet.
            </p>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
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

function permitsList(p: PermitSummary[]): PermitSummary[] {
  return p.slice(0, 5);
}

function leavesList(l: LeaveSummary[]): LeaveSummary[] {
  return l.slice(0, 5);
}

function attendanceList(a: AttendanceSummary[]): AttendanceSummary[] {
  return a.slice(0, 14);
}

function formatTime(value: Date | string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
