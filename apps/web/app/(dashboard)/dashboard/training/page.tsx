import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Plus, GraduationCap, CalendarClock, Users, CheckCheck } from "lucide-react";
import { db, schema } from "@/lib/db";
import { asc, eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrainingStatusBadge } from "@/components/hris/training/training-status-badge";
import { Calendar } from "@/components/hris/training/calendar";
import { getTrainingStats, listTrainings } from "@/lib/training-queries";
import { TRAINING_CATEGORY_LABELS, TRAINING_LOCATION_LABELS } from "@/lib/training-labels";
import { formatDateTime } from "@/lib/format";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageHeader } from "@/components/page-header";
import { resolveCrudPermissions } from "@/lib/permissions/page-guards";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Training & People Development",
  description:
    "Browse upcoming training sessions, manage the roster, and request to attend.",
};

export default async function TrainingPage() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Unauthenticated");
  const perms = await resolveCrudPermissions(actor, "training");
  const [trainings, stats, employees] = await Promise.all([
    listTrainings(),
    getTrainingStats(),
    db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.status, "active"))
      .orderBy(asc(schema.employees.firstName)),
  ]);
  const activeEmployeeCount = employees.length;

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Training & People Development"
        description="Browse upcoming training, request to attend, and track team development."
        action={
          perms.canCreate ? (
            <Button asChild>
              <Link href="/dashboard/training/new">
                <Plus aria-hidden="true" className="size-4" />
                New training
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Scheduled"
          value={String(stats.scheduled)}
          description="Upcoming sessions"
          icon={CalendarClock}
        />
        <StatCard
          title="In progress"
          value={String(stats.inProgress)}
          description="Active right now"
          icon={GraduationCap}
        />
        <StatCard
          title="Completed"
          value={String(stats.completed)}
          description="This cycle"
          icon={CheckCheck}
        />
        <StatCard
          title="Pending requests"
          value={String(stats.pendingRequests)}
          description={stats.pendingRequests > 0 ? "Awaiting HR review" : "All clear"}
          icon={Users}
        />
      </div>

      <Suspense fallback={null}>
        <TrainingTabs
          trainings={trainings}
          activeEmployeeCount={activeEmployeeCount}
        />
      </Suspense>
    </div>
  );
}

function TrainingTabs({
  trainings,
  activeEmployeeCount,
}: {
  trainings: Awaited<ReturnType<typeof listTrainings>>;
  activeEmployeeCount: number;
}) {
  const calendarEvents = trainings
    .filter((t) => t.status !== "cancelled")
    .map((t) => ({
      id: t.id,
      title: t.title,
      date: new Date(t.startAt),
      endDate: new Date(t.endAt),
      status: t.status,
      category: t.category,
      href: `/dashboard/training/${t.id}`,
    }));

  return (
    <Tabs defaultValue="calendar" className="w-full">
      <TabsList aria-label="Training views">
        <TabsTrigger value="calendar">Calendar</TabsTrigger>
        <TabsTrigger value="list">List</TabsTrigger>
        <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
        <TabsTrigger value="requests">
          Requests
          {activeEmployeeCount > 0 && (
            <span className="sr-only">(pending requests view)</span>
          )}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="calendar">
        <Calendar events={calendarEvents} />
      </TabsContent>
      <TabsContent value="list">
        <TrainingsList trainings={trainings} />
      </TabsContent>
      <TabsContent value="upcoming">
        <UpcomingTrainings trainings={trainings} />
      </TabsContent>
      <TabsContent value="requests">
        <RequestsCallout />
      </TabsContent>
    </Tabs>
  );
}

function TrainingsList({
  trainings,
}: {
  trainings: Awaited<ReturnType<typeof listTrainings>>;
}) {
  if (trainings.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm font-medium">No trainings yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create the first training session to get the program started.
          </p>
          <Button asChild className="mt-4">
            <Link href="/dashboard/training/new">
              <Plus aria-hidden="true" className="size-4" />
              New training
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }
  return (
    <ul role="list" className="space-y-3">
      {trainings.map((t) => {
        const start = new Date(t.startAt);
        const end = new Date(t.endAt);
        const seats = t.capacity
          ? `${t.approvedCount} / ${t.capacity}`
          : `${t.approvedCount}`;
        return (
          <li key={t.id}>
            <Link
              href={`/dashboard/training/${t.id}`}
              className="flex flex-col gap-2 rounded-lg border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:gap-4"
            >
              <div className="min-w-32 text-sm">
                <p className="font-medium">{formatDateTime(start)}</p>
                <p className="text-xs text-muted-foreground">
                  → {formatDateTime(end)}
                </p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-semibold">{t.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span>
                    {TRAINING_CATEGORY_LABELS[t.category as keyof typeof TRAINING_CATEGORY_LABELS] ?? t.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t.trainerName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {TRAINING_LOCATION_LABELS[t.location as keyof typeof TRAINING_LOCATION_LABELS] ?? t.location}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{seats} seats</span>
                {t.pendingCount > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    {t.pendingCount} pending
                  </span>
                )}
                <TrainingStatusBadge status={t.status as Parameters<typeof TrainingStatusBadge>[0]["status"]} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UpcomingTrainings({
  trainings,
}: {
  trainings: Awaited<ReturnType<typeof listTrainings>>;
}) {
  const now = new Date();
  const upcoming = trainings.filter(
    (t) => new Date(t.startAt) >= now && t.status !== "cancelled" && t.status !== "draft",
  );
  if (upcoming.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-sm font-medium">No upcoming trainings</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a training and publish it to see it here.
          </p>
        </CardContent>
      </Card>
    );
  }
  return (
    <ul role="list" className="space-y-3">
      {upcoming.map((t) => (
        <li key={t.id}>
          <Link
            href={`/dashboard/training/${t.id}`}
            className="flex flex-col gap-2 rounded-lg border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{t.title}</p>
              <TrainingStatusBadge status={t.status as Parameters<typeof TrainingStatusBadge>[0]["status"]} />
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDateTime(new Date(t.startAt))} with {t.trainerName}
            </p>
            <p className="text-xs text-muted-foreground">
              {t.pendingCount > 0
                ? `${t.pendingCount} request${t.pendingCount === 1 ? "" : "s"} awaiting review · `
                : ""}
              {t.approvedCount} approved
              {t.capacity ? ` of ${t.capacity}` : ""}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RequestsCallout() {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Enrollment requests</CardTitle>
        <CardDescription>
          Review and approve employee requests to attend trainings.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link href="/dashboard/training/requests">Open requests queue</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
