import "server-only";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { CurrentUser } from "@/lib/session";
import { isAdmin } from "./permissions";

export type LoanRow = {
  id: string;
  employeeId: string;
  purpose: string;
  notes: string | null;
  principalAmount: number;
  annualInterestRate: number;
  termMonths: number;
  installmentAmount: number;
  disbursementDate: Date | null;
  currency: string;
  status: string;
  managerDecisionBy: string | null;
  managerDecisionAt: Date | null;
  managerComment: string | null;
  hrDecisionBy: string | null;
  hrDecisionAt: Date | null;
  hrComment: string | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  employeeFirstName: string | null;
  employeeLastName: string | null;
  employeeEmail: string | null;
  employeeManagerId: string | null;
  managerName: string | null;
  hrName: string | null;
  paidCount: number;
  totalPaid: number;
};

const baseSelect = (extra: Record<string, unknown> = {}) => ({
  id: schema.employeeLoans.id,
  employeeId: schema.employeeLoans.employeeId,
  purpose: schema.employeeLoans.purpose,
  notes: schema.employeeLoans.notes,
  principalAmount: schema.employeeLoans.principalAmount,
  annualInterestRate: schema.employeeLoans.annualInterestRate,
  termMonths: schema.employeeLoans.termMonths,
  installmentAmount: schema.employeeLoans.installmentAmount,
  disbursementDate: schema.employeeLoans.disbursementDate,
  currency: schema.employeeLoans.currency,
  status: schema.employeeLoans.status,
  managerDecisionBy: schema.employeeLoans.managerDecisionBy,
  managerDecisionAt: schema.employeeLoans.managerDecisionAt,
  managerComment: schema.employeeLoans.managerComment,
  hrDecisionBy: schema.employeeLoans.hrDecisionBy,
  hrDecisionAt: schema.employeeLoans.hrDecisionAt,
  hrComment: schema.employeeLoans.hrComment,
  cancelledAt: schema.employeeLoans.cancelledAt,
  cancellationReason: schema.employeeLoans.cancellationReason,
  createdAt: schema.employeeLoans.createdAt,
  updatedAt: schema.employeeLoans.updatedAt,
  employeeFirstName: schema.employees.firstName,
  employeeLastName: schema.employees.lastName,
  employeeEmail: schema.employees.email,
  employeeManagerId: schema.employees.managerId,
  managerName: sql<string | null>`(SELECT e2.first_name || ' ' || e2.last_name FROM employees e2 WHERE e2.id = ${schema.employeeLoans.managerDecisionBy})`,
  hrName: sql<string | null>`(SELECT e3.first_name || ' ' || e3.last_name FROM employees e3 WHERE e3.id = ${schema.employeeLoans.hrDecisionBy})`,
  paidCount: sql<number>`(SELECT COUNT(*) FROM loan_payments lp WHERE lp.loan_id = ${schema.employeeLoans.id} AND lp.status = 'paid')`,
  totalPaid: sql<number>`(SELECT COALESCE(SUM(lp.amount), 0) FROM loan_payments lp WHERE lp.loan_id = ${schema.employeeLoans.id} AND lp.status = 'paid')`,
  ...extra,
});

/** List loans with optional filters (q, status, employeeId) and scope. */
export async function listLoans(filters: {
  q?: string;
  status?: string;
  employeeId?: string;
  scope?: string;
}, actor: CurrentUser | null) {
  const where = [];
  if (filters.status) {
    where.push(eq(schema.employeeLoans.status, filters.status as never));
  }
  if (filters.employeeId) {
    where.push(eq(schema.employeeLoans.employeeId, filters.employeeId));
  }
  if (filters.q) {
    const like = `%${filters.q}%`;
    where.push(
      sql`(${schema.employeeLoans.purpose} LIKE ${like} OR ${schema.employeeLoans.notes} LIKE ${like} OR ${schema.employees.firstName} LIKE ${like} OR ${schema.employees.lastName} LIKE ${like})`,
    );
  }
  if (filters.scope === "manager" && !isAdmin(actor)) {
    const reports = await db
      .select({ id: schema.employees.id })
      .from(schema.employees)
      .where(eq(schema.employees.managerId, actor?.employeeId ?? ""));
    if (reports.length === 0) return [];
    where.push(inArray(schema.employeeLoans.employeeId, reports.map((r) => r.id)));
  } else if (filters.scope === "mine" && actor) {
    where.push(eq(schema.employeeLoans.employeeId, actor.employeeId ?? ""));
  }

  return db
    .select(baseSelect())
    .from(schema.employeeLoans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.employeeLoans.employeeId),
    )
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(schema.employeeLoans.createdAt));
}

/** Fetch a single loan with employee + decision names and payment totals. */
export async function getLoan(id: string) {
  const rows = await db
    .select(baseSelect())
    .from(schema.employeeLoans)
    .leftJoin(
      schema.employees,
      eq(schema.employees.id, schema.employeeLoans.employeeId),
    )
    .where(eq(schema.employeeLoans.id, id))
    .limit(1);
  return rows[0] ?? null;
}

/** All payment rows for a loan, ordered by installment number. */
export async function getLoanPayments(loanId: string) {
  return db
    .select()
    .from(schema.loanPayments)
    .where(eq(schema.loanPayments.loanId, loanId))
    .orderBy(schema.loanPayments.installmentNo);
}