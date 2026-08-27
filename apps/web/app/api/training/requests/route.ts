import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { asc, desc, eq, sql } from "drizzle-orm";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

/**
 * Lists all pending enrollment requests across all trainings.
 * Used by the HR request queue page.
 */
export async function GET() {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "training", "view"); } catch (res) { return res as Response; }
  const rows = await db
    .select({
      id: schema.trainingEnrollments.id,
      trainingId: schema.trainingEnrollments.trainingId,
      trainingTitle: schema.trainings.title,
      trainingStartAt: schema.trainings.startAt,
      trainingLocation: schema.trainings.location,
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
      asc(schema.trainings.startAt),
    );
  return NextResponse.json({ data: rows });
}
