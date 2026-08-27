import { db, schema } from "@/lib/db";
import { and, asc, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import {
  TRAINING_CATEGORIES,
  TRAINING_LOCATIONS,
  TRAINING_STATUSES,
  type TrainingCategory,
  type TrainingLocation,
  type TrainingStatus,
} from "@office/db/schema";
import { getCurrentUser } from "@/lib/session";

// Re-export the client-safe labels so existing server-side call sites
// keep working without a separate import path. Client components should
// import from "./training-labels" directly.
export {
  TRAINING_CATEGORY_LABELS,
  TRAINING_LOCATION_LABELS,
  TRAINING_STATUS_LABELS,
  ENROLLMENT_STATUS_LABELS,
} from "./training-labels";

export type TrainingWithCounts = Awaited<
  ReturnType<typeof listTrainings>
>[number];

export async function listTrainings(filter: {
  q?: string;
  status?: TrainingStatus | "all";
  category?: TrainingCategory | "all";
  startFrom?: Date;
  startTo?: Date;
  limit?: number;
} = {}) {
  const conditions = [];
  if (filter.q) {
    const q = `%${filter.q.toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${schema.trainings.title})`, q),
        like(sql`lower(${schema.trainings.description})`, q),
        like(sql`lower(${schema.trainings.trainerName})`, q),
      ),
    );
  }
  if (filter.status && filter.status !== "all") {
    conditions.push(eq(schema.trainings.status, filter.status));
  }
  if (filter.category && filter.category !== "all") {
    conditions.push(eq(schema.trainings.category, filter.category));
  }
  if (filter.startFrom) {
    conditions.push(gte(schema.trainings.startAt, filter.startFrom));
  }
  if (filter.startTo) {
    conditions.push(lte(schema.trainings.startAt, filter.startTo));
  }

  const where = conditions.length ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: schema.trainings.id,
      title: schema.trainings.title,
      description: schema.trainings.description,
      category: schema.trainings.category,
      startAt: schema.trainings.startAt,
      endAt: schema.trainings.endAt,
      location: schema.trainings.location,
      venue: schema.trainings.venue,
      trainerName: schema.trainings.trainerName,
      trainerEmail: schema.trainings.trainerEmail,
      capacity: schema.trainings.capacity,
      materialsUrl: schema.trainings.materialsUrl,
      prerequisites: schema.trainings.prerequisites,
      status: schema.trainings.status,
      createdBy: schema.trainings.createdBy,
      createdAt: schema.trainings.createdAt,
      updatedAt: schema.trainings.updatedAt,
      approvedCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status IN ('approved','completed'))`,
      pendingCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status = 'pending')`,
      waitlistedCount: sql<number>`(SELECT COUNT(*) FROM training_enrollments WHERE training_enrollments.training_id = ${schema.trainings.id} AND training_enrollments.status = 'waitlisted')`,
    })
    .from(schema.trainings)
    .where(where)
    .orderBy(asc(schema.trainings.startAt))
    .limit(filter.limit ?? 200);

  return rows;
}

export async function getTrainingById(id: string) {
  const row = await db
    .select({
      id: schema.trainings.id,
      title: schema.trainings.title,
      description: schema.trainings.description,
      category: schema.trainings.category,
      startAt: schema.trainings.startAt,
      endAt: schema.trainings.endAt,
      location: schema.trainings.location,
      venue: schema.trainings.venue,
      trainerName: schema.trainings.trainerName,
      trainerEmail: schema.trainings.trainerEmail,
      capacity: schema.trainings.capacity,
      materialsUrl: schema.trainings.materialsUrl,
      prerequisites: schema.trainings.prerequisites,
      status: schema.trainings.status,
      createdBy: schema.trainings.createdBy,
      createdAt: schema.trainings.createdAt,
      updatedAt: schema.trainings.updatedAt,
      creatorName: sql<string | null>`(SELECT first_name || ' ' || last_name FROM employees WHERE id = ${schema.trainings.createdBy})`,
    })
    .from(schema.trainings)
    .where(eq(schema.trainings.id, id))
    .get();
  return row ?? null;
}

export async function listEnrollmentsForTraining(trainingId: string) {
  return db
    .select({
      id: schema.trainingEnrollments.id,
      trainingId: schema.trainingEnrollments.trainingId,
      employeeId: schema.trainingEnrollments.employeeId,
      employeeName: sql<string>`(SELECT first_name || ' ' || last_name FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      employeeEmail: sql<string>`(SELECT email FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      employeeTitle: sql<string | null>`(SELECT title FROM employees WHERE id = ${schema.trainingEnrollments.employeeId})`,
      departmentName: sql<string | null>`(SELECT d.name FROM employees e JOIN departments d ON d.id = e.department_id WHERE e.id = ${schema.trainingEnrollments.employeeId})`,
      status: schema.trainingEnrollments.status,
      employeeInitiated: schema.trainingEnrollments.employeeInitiated,
      requestedAt: schema.trainingEnrollments.requestedAt,
      decidedAt: schema.trainingEnrollments.decidedAt,
      decidedBy: schema.trainingEnrollments.decidedBy,
      decidedByName: sql<string | null>`(SELECT first_name || ' ' || last_name FROM employees WHERE id = ${schema.trainingEnrollments.decidedBy})`,
      decisionNote: schema.trainingEnrollments.decisionNote,
      attendanceScore: schema.trainingEnrollments.attendanceScore,
      feedback: schema.trainingEnrollments.feedback,
      cancelledAt: schema.trainingEnrollments.cancelledAt,
      cancellationReason: schema.trainingEnrollments.cancellationReason,
    })
    .from(schema.trainingEnrollments)
    .where(eq(schema.trainingEnrollments.trainingId, trainingId))
    .orderBy(
      asc(schema.trainingEnrollments.status),
      asc(schema.trainingEnrollments.requestedAt),
    );
}

export async function listEnrollmentsForEmployee(employeeId: string) {
  return db
    .select({
      id: schema.trainingEnrollments.id,
      trainingId: schema.trainingEnrollments.trainingId,
      trainingTitle: schema.trainings.title,
      trainingStartAt: schema.trainings.startAt,
      trainingEndAt: schema.trainings.endAt,
      trainingLocation: schema.trainings.location,
      trainingVenue: schema.trainings.venue,
      trainingTrainerName: schema.trainings.trainerName,
      trainingStatus: schema.trainings.status,
      status: schema.trainingEnrollments.status,
      employeeInitiated: schema.trainingEnrollments.employeeInitiated,
      requestedAt: schema.trainingEnrollments.requestedAt,
      decidedAt: schema.trainingEnrollments.decidedAt,
      decisionNote: schema.trainingEnrollments.decisionNote,
      attendanceScore: schema.trainingEnrollments.attendanceScore,
    })
    .from(schema.trainingEnrollments)
    .innerJoin(
      schema.trainings,
      eq(schema.trainings.id, schema.trainingEnrollments.trainingId),
    )
    .where(eq(schema.trainingEnrollments.employeeId, employeeId))
    .orderBy(desc(schema.trainings.startAt));
}

export async function getPendingRequestCount(): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(schema.trainingEnrollments)
    .where(eq(schema.trainingEnrollments.status, "pending"));
  return count;
}

export async function getEnrollmentForEmployeeTraining(
  trainingId: string,
  employeeId: string,
) {
  return db
    .select()
    .from(schema.trainingEnrollments)
    .where(
      and(
        eq(schema.trainingEnrollments.trainingId, trainingId),
        eq(schema.trainingEnrollments.employeeId, employeeId),
      ),
    )
    .get();
}

export async function getTrainingStats(): Promise<{
  total: number;
  scheduled: number;
  inProgress: number;
  completed: number;
  upcomingThisWeek: number;
  pendingRequests: number;
  totalEnrollments: number;
  completedThisMonth: number;
}> {
  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [trainingTotals, enrollmentTotals, pendingCount] = await Promise.all([
    db
      .select({
        total: sql<number>`COUNT(*)`,
        scheduled: sql<number>`SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END)`,
        inProgress: sql<number>`SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END)`,
        completed: sql<number>`SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END)`,
        upcomingThisWeek: sql<number>`SUM(CASE WHEN status = 'scheduled' AND start_at >= ${Math.floor(now.getTime() / 1000)} AND start_at <= ${Math.floor(weekFromNow.getTime() / 1000)} THEN 1 ELSE 0 END)`,
      })
      .from(schema.trainings)
      .get(),
    db
      .select({
        totalEnrollments: sql<number>`COUNT(*)`,
        completedThisMonth: sql<number>`SUM(CASE WHEN status = 'completed' AND decided_at >= ${Math.floor(monthStart.getTime() / 1000)} THEN 1 ELSE 0 END)`,
      })
      .from(schema.trainingEnrollments)
      .get(),
    db
      .select({ c: sql<number>`COUNT(*)` })
      .from(schema.trainingEnrollments)
      .where(eq(schema.trainingEnrollments.status, "pending"))
      .get(),
  ]);

  return {
    total: trainingTotals?.total ?? 0,
    scheduled: trainingTotals?.scheduled ?? 0,
    inProgress: trainingTotals?.inProgress ?? 0,
    completed: trainingTotals?.completed ?? 0,
    upcomingThisWeek: trainingTotals?.upcomingThisWeek ?? 0,
    pendingRequests: pendingCount?.c ?? 0,
    totalEnrollments: enrollmentTotals?.totalEnrollments ?? 0,
    completedThisMonth: enrollmentTotals?.completedThisMonth ?? 0,
  };
}

export function isHrActor(actorEmail: string | null | undefined): boolean {
  // While auth is stubbed, anyone authenticated is treated as HR-capable.
  // Once real auth is wired, replace with a role lookup via getCurrentEmployee.
  if (!actorEmail) return false;
  return actorEmail.toLowerCase().endsWith("@office.dev");
}

export async function getActorIsHr(): Promise<boolean> {
  const actor = await getCurrentUser();
  if (!actor) return false;
  return isHrActor(actor.email);
}

export {
  TRAINING_STATUSES,
  TRAINING_CATEGORIES,
  TRAINING_LOCATIONS,
  type TrainingStatus,
  type TrainingCategory,
  type TrainingLocation,
};
