import type { Metadata } from "next";
import Link from "next/link";
import {
  ClipboardList,
  ListChecks,
  UserCheck,
  Sparkles,
  Plus,
} from "lucide-react";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatRelativeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Onboarding",
  description: "Run structured onboarding for new hires with reusable templates and progress tracking.",
};

const MONTH_SECONDS = 30 * 24 * 60 * 60;

export default async function OnboardingOverviewPage() {
  // eslint-disable-next-line react-hooks/purity -- request-time in server component
  const now = Math.floor(Date.now() / 1000);
  const monthAgo = now - MONTH_SECONDS;

  const [stats, inProgress, recentTemplates] = await Promise.all([
    db
      .select({
        active: sql<number>`SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END)`,
        completedMonth: sql<number>`SUM(CASE WHEN status = 'completed' AND completed_at >= ${monthAgo} THEN 1 ELSE 0 END)`,
        awaitingPlan: sql<number>`SUM(CASE WHEN status = 'not_started' THEN 1 ELSE 0 END)`,
        templates: sql<number>`(SELECT COUNT(*) FROM onboarding_templates)`,
      })
      .from(schema.onboardingPlans),
    db
      .select({
        id: schema.onboardingPlans.id,
        employeeId: schema.employees.id,
        employeeFirstName: schema.employees.firstName,
        employeeLastName: schema.employees.lastName,
        employeeEmail: schema.employees.email,
        templateName: schema.onboardingTemplates.name,
        startDate: schema.onboardingPlans.startDate,
        targetCompletionDate: schema.onboardingPlans.targetCompletionDate,
        totalTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id})`,
        completedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'completed')`,
        skippedTasks: sql<number>`(SELECT COUNT(*) FROM onboarding_plan_tasks t WHERE t.plan_id = ${schema.onboardingPlans.id} AND t.status = 'skipped')`,
      })
      .from(schema.onboardingPlans)
      .leftJoin(
        schema.employees,
        eq(schema.employees.id, schema.onboardingPlans.employeeId),
      )
      .leftJoin(
        schema.onboardingTemplates,
        eq(schema.onboardingTemplates.id, schema.onboardingPlans.templateId),
      )
      .where(eq(schema.onboardingPlans.status, "in_progress"))
      .orderBy(desc(schema.onboardingPlans.createdAt))
      .limit(8),
    db
      .select({
        id: schema.onboardingTemplates.id,
        name: schema.onboardingTemplates.name,
        taskCount: sql<number>`(SELECT COUNT(*) FROM onboarding_template_tasks t WHERE t.template_id = ${schema.onboardingTemplates.id})`,
      })
      .from(schema.onboardingTemplates)
      .orderBy(desc(schema.onboardingTemplates.createdAt))
      .limit(5),
  ]);

  const s = stats[0] ?? { active: 0, completedMonth: 0, awaitingPlan: 0, templates: 0 };

  return (
    <div className="enter-up space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            Onboarding
          </h1>
          <p className="text-sm text-muted-foreground">
            Run structured onboarding for new hires — pick a template, track tasks, and graduate them to active.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/onboarding/templates">
              <ClipboardList aria-hidden="true" className="size-4" />
              Templates
            </Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/onboarding/hires">
              <UserCheck aria-hidden="true" className="size-4" />
              Active hires
            </Link>
          </Button>
        </div>
      </div>

      <div className="stagger grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active plans"
          value={String(s.active ?? 0)}
          description="Currently in progress"
          icon={ListChecks}
        />
        <StatCard
          title="Completed (30d)"
          value={String(s.completedMonth ?? 0)}
          description="New hires graduated"
          icon={UserCheck}
        />
        <StatCard
          title="Awaiting plan"
          value={String(s.awaitingPlan ?? 0)}
          description="Not started yet"
          icon={Sparkles}
        />
        <StatCard
          title="Templates"
          value={String(s.templates ?? 0)}
          description="Reusable plans available"
          icon={ClipboardList}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>In progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {inProgress.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active plans right now. Start one from the{" "}
                <Link
                  className="underline"
                  href="/dashboard/onboarding/hires"
                >
                  active hires
                </Link>{" "}
                page.
              </p>
            ) : (
              inProgress.map((p) => {
                const denom = Math.max(1, p.totalTasks - p.skippedTasks);
                const percent = Math.round((p.completedTasks / denom) * 100);
                return (
                  <Link
                    key={p.id}
                    href={`/dashboard/onboarding/plans/${p.id}`}
                    className="block rounded-md border p-3 transition hover:border-foreground/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium">
                        {p.employeeFirstName} {p.employeeLastName}
                      </p>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {percent}%
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {p.templateName ?? "Default tasks"} · started{" "}
                      {formatDate(p.startDate)} ({formatRelativeTime(p.startDate)})
                    </p>
                    <Progress
                      className="mt-2"
                      value={percent}
                      label={`${p.employeeFirstName ?? ""} onboarding progress`}
                    />
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest templates</CardTitle>
          </CardHeader>
          <CardContent>
            {recentTemplates.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  No templates yet. Create one to standardize how new hires get started.
                </p>
                <Button asChild size="sm">
                  <Link href="/dashboard/onboarding/templates">
                    <Plus aria-hidden="true" className="size-4" />
                    Create template
                  </Link>
                </Button>
              </div>
            ) : (
              <ul className="space-y-2 text-sm">
                {recentTemplates.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <Link
                      href={`/dashboard/onboarding/templates/${t.id}`}
                      className="hover:underline"
                    >
                      {t.name}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {t.taskCount} task{t.taskCount === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
