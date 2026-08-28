"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CAPACITY_STATUS_LABEL,
  CAPACITY_STATUS_VARIANT,
  classifyUtilization,
} from "@/lib/work/work-labels";
import type {
  CapacityRow,
  CapacitySummary,
  CapacityStatus,
} from "@/lib/work/work-types";

type CapacityMatrixProps = {
  rows: CapacityRow[];
  summary: CapacitySummary;
};

type StatusFilter = "all" | CapacityStatus;
type DepartmentFilter = { id: string; label: string };

export function CapacityMatrix({ rows, summary }: CapacityMatrixProps) {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [departmentId, setDepartmentId] = React.useState<string>("__all__");
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});

  const departmentOptions = React.useMemo<DepartmentFilter[]>(() => {
    const seen = new Map<string, string>();
    for (const r of rows) {
      const key = r.departmentId ?? "__none__";
      if (!seen.has(key)) seen.set(key, r.departmentName ?? "Unassigned");
    }
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [rows]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.capacityStatus !== status) return false;
      if (departmentId !== "__all__" && (r.departmentId ?? "__none__") !== departmentId) {
        return false;
      }
      if (q) {
        const hay = [
          r.employeeName,
          r.employeeEmail,
          r.employeeNumber,
          r.departmentName,
          r.roleName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, status, departmentId]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
        <SummaryStat
          title="Active staff"
          value={summary.totalStaff}
          description="Currently active or on leave"
        />
        <SummaryStat
          title="Average utilization"
          value={`${summary.averageUtilizationPct}%`}
          description="Allocated hours / 40h weekly"
        />
        <SummaryStat
          title="Optimal load"
          value={summary.optimalCount}
          description="40-90% utilized"
        />
        <SummaryStat
          title="Overloaded"
          value={summary.overloadedCount}
          description=">100% allocated"
        />
      </div>

      <section className="rounded-lg border">
        <header className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">By department</h2>
            <p className="text-xs text-muted-foreground">
              Sorted by average utilization.
            </p>
          </div>
        </header>
        <ul className="divide-y">
          {summary.byDepartment.length === 0 && (
            <li className="p-4 text-sm text-muted-foreground">
              No department data yet.
            </li>
          )}
          {summary.byDepartment.map((d) => (
            <li
              key={d.departmentId ?? "__none__"}
              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{d.departmentName}</p>
                <p className="text-xs text-muted-foreground">
                  {d.headcount} staff · {d.totalAllocatedHours}h allocated · {d.totalLoggedHours}h logged
                </p>
              </div>
              <div className="flex w-full max-w-sm items-center gap-3 sm:w-auto">
                <Progress
                  value={Math.min(100, d.averageUtilizationPct)}
                  aria-label={`${d.departmentName} utilization ${d.averageUtilizationPct}%`}
                />
                <span className="w-14 text-right text-sm font-medium">
                  {d.averageUtilizationPct}%
                </span>
                {d.overloadedCount > 0 && (
                  <Badge variant="destructive" className="capitalize">
                    {d.overloadedCount} overloaded
                  </Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-lg border p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Employee workload</h2>
            <p className="text-xs text-muted-foreground">
              {filtered.length} of {rows.length} employees match your filters.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, role…"
              className="sm:w-64"
              aria-label="Search employees"
            />
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as StatusFilter)}
            >
              <SelectTrigger className="sm:w-44" aria-label="Filter by workload status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="optimal">Optimal</SelectItem>
                <SelectItem value="full">Full</SelectItem>
                <SelectItem value="overloaded">Overloaded</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={departmentId}
              onValueChange={setDepartmentId}
            >
              <SelectTrigger className="sm:w-44" aria-label="Filter by department">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All departments</SelectItem>
                {departmentOptions.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <ul className="divide-y">
          {filtered.length === 0 && (
            <li className="p-6 text-sm text-muted-foreground">
              No employees match the current filters.
            </li>
          )}
          {filtered.map((r) => {
            const isOpen = !!expanded[r.employeeId];
            const badge = classifyUtilization(r.utilizationPct);
            return (
              <li key={r.employeeId} className="space-y-2 p-3">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">{r.employeeName}</p>
                      <Badge variant={CAPACITY_STATUS_VARIANT[badge] ?? "secondary"}>
                        {CAPACITY_STATUS_LABEL[badge]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {r.roleName ?? "—"} · {r.departmentName ?? "Unassigned"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {r.employeeNumber} · {r.employeeEmail}
                    </p>
                  </div>
                  <div className="flex w-full items-center gap-3 md:w-auto md:min-w-[320px]">
                    <Progress
                      value={Math.min(100, r.utilizationPct)}
                      aria-label={`${r.employeeName} utilization ${r.utilizationPct}%`}
                      className="flex-1"
                    />
                    <span className="w-14 text-right text-sm font-medium">
                      {r.utilizationPct}%
                    </span>
                    <div className="hidden text-right text-xs text-muted-foreground sm:block">
                      <p>
                        {r.loggedHours} / {r.allocatedHours}h
                      </p>
                      <p>{r.activeTaskCount} active</p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {r.allocatedHours}h allocated of {r.weeklyCapacityHours}h weekly capacity
                  </span>
                  {r.activeTaskCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded((m) => ({ ...m, [r.employeeId]: !m[r.employeeId] }))
                      }
                      className="inline-flex items-center gap-1 font-medium text-foreground/80 hover:text-foreground"
                    >
                      {isOpen ? "Hide" : "Show"} active tasks
                      {isOpen ? (
                        <ChevronUp aria-hidden="true" className="size-3.5" />
                      ) : (
                        <ChevronDown aria-hidden="true" className="size-3.5" />
                      )}
                    </button>
                  )}
                </div>
                {isOpen && (
                  <ul className="ml-2 space-y-1 border-l pl-3 text-xs">
                    {r.activeTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-1"
                      >
                        <Link
                          href={`/dashboard/work/projects/${t.projectId}`}
                          className="hover:underline"
                        >
                          {t.title}
                        </Link>
                        <span className="inline-flex items-center gap-2 text-muted-foreground">
                          <span className="font-mono text-[10px]">{t.taskNumber}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock aria-hidden="true" className="size-3" />
                            {t.loggedHours}/{t.estimatedHours}h
                          </span>
                          {t.dueDate && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays aria-hidden="true" className="size-3" />
                              {new Date(t.dueDate).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          )}
                          <Badge variant="outline" className="capitalize">
                            {t.status.replace("_", " ")}
                          </Badge>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function SummaryStat({
  title,
  value,
  description,
}: {
  title: string;
  value: number | string;
  description?: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {description && (
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <TrendingUp aria-hidden="true" className="size-3" />
          {description}
        </p>
      )}
    </div>
  );
}
