import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime, formatDateTime } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { LiveRegion } from "@/components/ui/live-region";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Training requests",
  description: "Pending enrollment requests awaiting HR approval.",
};

type RequestRow = {
  id: string;
  trainingId: string;
  trainingTitle: string;
  trainingStartAt: Date;
  trainingTrainerName: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  employeeTitle: string | null;
  departmentName: string | null;
  requestedAt: Date;
  decisionNote: string | null;
};

export default async function TrainingRequestsPage() {
  // While auth is stubbed, the page is accessible to anyone signed in.
  await getCurrentUser();

  const rows = await db
    .select({
      id: schema.trainingEnrollments.id,
      trainingId: schema.trainingEnrollments.trainingId,
      trainingTitle: schema.trainings.title,
      trainingStartAt: schema.trainings.startAt,
      trainingTrainerName: schema.trainings.trainerName,
      employeeId: schema.trainingEnrollments.employeeId,
      employeeName: sql<string>`(SELECT first_name || ' ' || last_name FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      employeeEmail: sql<string>`(SELECT email FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      employeeTitle: sql<string | null>`(SELECT title FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      departmentName: sql<string | null>`(SELECT d.name FROM employees e JOIN departments d ON d.id = e.department_id WHERE e.id = ${schema.trainingEnrollments.employeeId})`,
      requestedAt: schema.trainingEnrollments.requestedAt,
      decisionNote: schema.trainingEnrollments.decisionNote,
    })
    .from(schema.trainingEnrollments)
    .innerJoin(
      schema.trainings,
      eq(schema.trainings.id, schema.trainingEnrollments.trainingId),
    )
    .where(eq(schema.trainingEnrollments.status, "pending"))
    .orderBy(
      desc(schema.trainingEnrollments.requestedAt),
    );

  // Group by training so the queue reads as a list of "trainings with
  // outstanding requests", which matches how HR triages.
  const grouped = new Map<string, {
    trainingId: string;
    trainingTitle: string;
    trainingStartAt: Date;
    trainingTrainerName: string;
    requests: RequestRow[];
  }>();
  for (const r of rows) {
    const entry = grouped.get(r.trainingId) ?? {
      trainingId: r.trainingId,
      trainingTitle: r.trainingTitle,
      trainingStartAt: r.trainingStartAt,
      trainingTrainerName: r.trainingTrainerName,
      requests: [],
    };
    entry.requests.push(r);
    grouped.set(r.trainingId, entry);
  }
  const groups = Array.from(grouped.values()).sort(
    (a, b) => a.trainingStartAt.getTime() - b.trainingStartAt.getTime(),
  );
  const totalRequests = rows.length;

  return (
    <div className="enter-up space-y-4">
      <PageHeader
        title="Training requests"
        description="Pending enrollment requests awaiting HR approval."
      />
      <LiveRegion politeness="polite">
        {totalRequests === 0
          ? "No pending training requests."
          : `${totalRequests} pending request${totalRequests === 1 ? "" : "s"} across ${groups.length} training${groups.length === 1 ? "" : "s"}.`}
      </LiveRegion>

      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium">No pending requests</p>
            <p className="mt-1 text-sm text-muted-foreground">
              When an employee requests to attend a training, it will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ul role="list" className="space-y-4">
          {groups.map((g) => (
            <li key={g.trainingId}>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle as="h3">
                        <Link
                          href={`/dashboard/training/${g.trainingId}`}
                          className="hover:underline focus-visible:underline focus-visible:outline-none"
                        >
                          {g.trainingTitle}
                        </Link>
                      </CardTitle>
                      <CardDescription>
                        {formatDateTime(g.trainingStartAt)} · {g.trainingTrainerName}
                      </CardDescription>
                    </div>
                    <Badge variant="warning" className="gap-1">
                      {g.requests.length} pending
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul role="list" className="divide-y">
                    {g.requests.map((r) => (
                      <li
                        key={r.id}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="truncate text-sm font-medium">
                            {r.employeeName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {r.employeeTitle ? `${r.employeeTitle} · ` : ""}
                            {r.departmentName ? `${r.departmentName} · ` : ""}
                            {r.employeeEmail}
                          </p>
                          {r.decisionNote && (
                            <p className="mt-1 text-xs italic text-muted-foreground">
                              “{r.decisionNote}”
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground sm:flex-col sm:items-end sm:gap-1">
                          <span>Requested {formatRelativeTime(r.requestedAt)}</span>
                        </div>
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/dashboard/training/${g.trainingId}`}>
                            Review on training
                          </Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
