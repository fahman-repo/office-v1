import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { listLoans } from "@/lib/loans/queries";
import { installment } from "@/lib/loans/installments";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  employeeId: z.string().min(1),
  purpose: z.string().min(1).max(200),
  notes: z.string().max(2000).optional().nullable(),
  principalAmount: z.number().positive(),
  annualInterestRate: z.number().nonnegative().default(0),
  termMonths: z.number().int().min(1).max(120),
  currency: z.string().min(1).max(8).default("IDR"),
  disbursementDate: z
    .string()
    .transform((s) => (s ? new Date(s) : null))
    .optional()
    .nullable(),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "loans", "view"); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  const { searchParams } = new URL(request.url);
  const rows = await listLoans(
    {
      q: searchParams.get("q") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      employeeId: searchParams.get("employeeId") ?? undefined,
      scope: searchParams.get("scope") ?? undefined,
    },
    actor,
  );
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "loans", "create"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const employeeRows = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, data.employeeId))
    .limit(1);
  const employee = employeeRows[0];
  if (!employee) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }
  if (!employee.managerId) {
    return NextResponse.json(
      { error: "Cannot create a loan: the employee has no direct manager assigned. Ask HR to set a manager first." },
      { status: 409 },
    );
  }

  const installmentAmount = Number(
    installment(data.principalAmount, data.annualInterestRate, data.termMonths).toFixed(2),
  );

  try {
    const [loan] = await db
      .insert(schema.employeeLoans)
      .values({
        employeeId: data.employeeId,
        purpose: data.purpose,
        notes: data.notes ?? null,
        principalAmount: data.principalAmount,
        annualInterestRate: data.annualInterestRate,
        termMonths: data.termMonths,
        installmentAmount,
        disbursementDate: data.disbursementDate ?? null,
        currency: data.currency,
        status: "pending_manager",
      })
      .returning();
    if (!loan) throw new Error("Failed to create loan");

    const paymentRows = Array.from({ length: data.termMonths }, (_, i) => ({
      loanId: loan.id,
      employeeId: data.employeeId,
      installmentNo: i + 1,
      amount: installmentAmount,
      currency: data.currency,
      status: "scheduled" as const,
    }));
    await db.insert(schema.loanPayments).values(paymentRows);

    void recordAudit({
      entity: "employee_loan",
      entityId: loan.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(loan),
    });
    return NextResponse.json(loan, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Create failed" },
      { status: 409 },
    );
  }
}