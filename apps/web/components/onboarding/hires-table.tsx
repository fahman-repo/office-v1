"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Play, UserPlus } from "lucide-react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { PlanStatusBadge } from "@/components/onboarding/plan-status-badge";
import { StartOnboardingSheet } from "@/components/onboarding/start-onboarding-sheet";
import { formatDate } from "@/lib/format";

type Employee = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  employeeNumber: string;
  avatarUrl: string | null;
  hireDate: Date | string;
  status: string;
};

type Template = { id: string; name: string; departmentId: string | null };

type Plan = {
  planId: string;
  planStatus: string;
  totalTasks: number;
  completedTasks: number;
};

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export function HiresTable({
  employees,
  templates,
  planByEmployee,
}: {
  employees: Employee[];
  templates: Template[];
  planByEmployee: Record<string, Plan>;
}) {
  const router = useRouter();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [active, setActive] = React.useState<Employee | null>(null);

  if (employees.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
          <UserPlus aria-hidden="true" className="size-6" />
          <p>No employees are currently in onboarding status.</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/people">Go to People</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className="p-0">
          <ul className="divide-y">
            {employees.map((e) => {
              const plan = planByEmployee[e.id];
              const denom = Math.max(1, plan?.totalTasks ?? 0);
              const pct = plan
                ? Math.round((plan.completedTasks / denom) * 100)
                : 0;
              return (
                <li
                  key={e.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="size-10">
                      {e.avatarUrl ? (
                        <AvatarImage src={e.avatarUrl} alt={`${e.firstName} ${e.lastName}`} />
                      ) : null}
                      <AvatarFallback>
                        {initials(e.firstName, e.lastName)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <Link
                        href={`/dashboard/people/${e.id}`}
                        className="font-medium hover:underline"
                      >
                        {e.firstName} {e.lastName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {e.email} · {e.employeeNumber} · hired {formatDate(e.hireDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:min-w-[16rem]">
                    {plan ? (
                      <div className="flex flex-1 items-center gap-2">
                        <PlanStatusBadge status={plan.planStatus} />
                        <Progress
                          className="flex-1"
                          value={pct}
                          label={`${e.firstName} progress`}
                        />
                        <span className="tabular-nums text-xs text-muted-foreground">
                          {plan.completedTasks}/{plan.totalTasks}
                        </span>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/dashboard/onboarding/plans/${plan.planId}`}>
                            Open
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => {
                          setActive(e);
                          setSheetOpen(true);
                        }}
                      >
                        <Play aria-hidden="true" className="size-4" />
                        Start onboarding
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <StartOnboardingSheet
        open={sheetOpen}
        onOpenChange={(o) => {
          setSheetOpen(o);
          if (!o) {
            setActive(null);
            router.refresh();
          }
        }}
        employee={active}
        templates={templates}
      />
    </>
  );
}
