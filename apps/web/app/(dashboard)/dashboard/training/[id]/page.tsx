import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { db, schema } from "@/lib/db";
import { asc, eq, sql } from "drizzle-orm";
import { TrainingDetailTabs } from "@/components/hris/training/training-detail-tabs";
import { TrainingStatusBadge } from "@/components/hris/training/training-status-badge";
import {
  getTrainingById,
  listEnrollmentsForTraining,
} from "@/lib/training-queries";
import type { ManageableEnrollment } from "@/components/hris/training/manage-enrollments";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await getTrainingById(id);
  if (!t) return { title: "Training" };
  return {
    title: t.title,
    description: t.description ?? `Training session led by ${t.trainerName}.`,
  };
}

export default async function TrainingDetailPage({ params }: Props) {
  const { id } = await params;
  const training = await getTrainingById(id);
  if (!training) notFound();

  // Compose the detail view from three sources: the training row, the
  // enrollment rows, and a per-training headcount (for capacity math).
  const [enrollments, headcount] = await Promise.all([
    listEnrollmentsForTraining(id),
    db
      .select({
        approvedCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status IN ('approved','completed'))`,
        pendingCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status = 'pending')`,
        waitlistedCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status = 'waitlisted')`,
      })
      .from(schema.trainings)
      .where(eq(schema.trainings.id, id))
      .get(),
  ]);

  // For the HR "assign" picker we need every active employee NOT already
  // enrolled in this training.
  const enrolledIds = new Set(enrollments.map((e) => e.employeeId));
  const unassignedRows = await db
    .select({
      id: schema.employees.id,
      firstName: schema.employees.firstName,
      lastName: schema.employees.lastName,
      title: schema.employees.title,
      departmentName: schema.departments.name,
    })
    .from(schema.employees)
    .leftJoin(
      schema.departments,
      eq(schema.departments.id, schema.employees.departmentId),
    )
    .where(eq(schema.employees.status, "active"))
    .orderBy(asc(schema.employees.firstName));
  const unassignedEmployees = unassignedRows
    .filter((e) => !enrolledIds.has(e.id))
    .map((e) => ({
      id: e.id,
      label: `${e.firstName} ${e.lastName}`,
      subLabel: e.title ?? e.departmentName ?? undefined,
    }));

  const manageable: ManageableEnrollment[] = enrollments.map((e) => ({
    id: e.id,
    trainingId: e.trainingId,
    employeeId: e.employeeId,
    employeeName: e.employeeName,
    employeeEmail: e.employeeEmail,
    employeeTitle: e.employeeTitle,
    departmentName: e.departmentName,
    status: e.status as ManageableEnrollment["status"],
    employeeInitiated: e.employeeInitiated,
    requestedAt: e.requestedAt,
    decidedAt: e.decidedAt,
    decidedByName: e.decidedByName,
    decisionNote: e.decisionNote,
    attendanceScore: e.attendanceScore,
  }));

  return (
    <div className="enter-up space-y-4">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/training">
            <ArrowLeft aria-hidden="true" className="size-4" />
            All trainings
          </Link>
        </Button>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight focus:outline-none"
          >
            {training.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            Led by {training.trainerName}
            {training.creatorName ? ` · created by ${training.creatorName}` : ""}
          </p>
        </div>
        <TrainingStatusBadge status={training.status as Parameters<typeof TrainingStatusBadge>[0]["status"]} />
      </div>

      <TrainingDetailTabs
        training={{
          id: training.id,
          title: training.title,
          description: training.description,
          category: training.category,
          startAt: training.startAt,
          endAt: training.endAt,
          location: training.location,
          venue: training.venue,
          trainerName: training.trainerName,
          trainerEmail: training.trainerEmail,
          capacity: training.capacity,
          materialsUrl: training.materialsUrl,
          prerequisites: training.prerequisites,
          status: training.status,
          approvedCount: headcount?.approvedCount ?? 0,
          pendingCount: headcount?.pendingCount ?? 0,
          waitlistedCount: headcount?.waitlistedCount ?? 0,
        }}
        enrollments={manageable}
        unassignedEmployees={unassignedEmployees}
        myEnrollment={null}
      />
    </div>
  );
}
