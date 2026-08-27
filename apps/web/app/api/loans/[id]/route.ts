import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and, count } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { getLoan, getLoanPayments } from "@/lib/loans/queries";
import {
  isAdmin,
  getHrApproverId,
  canManagerDecideLoan,
  canHrDecideLoan,
  canMarkPaid,
} from "@/lib/loans/permissions";
import { LOAN_STATUSES } from "@office/db/schema";

export const dynamic = "force-dynamic";

type LoanStatus = (typeof LOAN_STATUSES)[number];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "loans", "view"); } catch (res) { return res as Response; }
  const { id } = await params;
  const loan = await getLoan(id);
  if (!loan) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(loan);
}

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("cancel"),
    reason: z.string().min(1).max(500),
  }),
  z.object({
    action: z.literal("decide_manager"),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("decide_hr"),
    decision: z.enum(["approved", "rejected"]),
    comment: z.string().max(2000).optional().nullable(),
  }),
  z.object({
    action: z.literal("mark_paid"),
    installmentId: z.string().min(1),
    paymentReference: z.string().min(1).max(120),
    notes: z.string().max(2000).optional().nullable(),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "loans", "update"); } catch (res) { return res as Response; }
  const { id } = await params;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(schema.employeeLoans)
    .where(eq(schema.employeeLoans.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const loan = existing[0]!;
  const current = loan.status as LoanStatus;

  const employeeRow = await db
    .select({ managerId: schema.employees.managerId })
    .from(schema.employees)
    .where(eq(schema.employees.id, loan.employeeId))
    .limit(1);
  const requesterManagerId = employeeRow[0]?.managerId ?? null;

  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const now = new Date();
  const updates: Record<string, unknown> = { updatedAt: now };

  switch (parsed.data.action) {
    case "cancel": {
      if (current !== "pending_manager" && current !== "pending_hr") {
        return NextResponse.json(
          { error: `Cannot cancel a loan in status "${current}".` },
          { status: 409 },
        );
      }
      updates.status = "cancelled";
      updates.cancelledAt = now;
      updates.cancellationReason = parsed.data.reason;
      break;
    }
    case "decide_manager": {
      if (current !== "pending_manager") {
        return NextResponse.json(
          {
            error: `Manager decision is only allowed when status is "pending_manager" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      if (!canManagerDecideLoan(me, { employeeId: loan.employeeId, status: current }, requesterManagerId)) {
        return NextResponse.json(
          { error: "Only the requester's direct manager can make the manager decision." },
          { status: 403 },
        );
      }
      const managerId = isAdmin(me) ? requesterManagerId : me.employeeId ?? me.id;
      if (!managerId) {
        return NextResponse.json(
          { error: "The requester has no manager assigned." },
          { status: 409 },
        );
      }
      updates.managerDecisionBy = managerId;
      updates.managerDecisionAt = now;
      updates.managerComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "pending_hr" : "rejected";
      break;
    }
    case "decide_hr": {
      if (current !== "pending_hr") {
        return NextResponse.json(
          {
            error: `HR decision is only allowed when status is "pending_hr" (current: "${current}").`,
          },
          { status: 409 },
        );
      }
      if (!(await canHrDecideLoan(me, { employeeId: loan.employeeId, status: current }))) {
        return NextResponse.json(
          { error: "Only HR approvers can make the HR decision." },
          { status: 403 },
        );
      }
      let hrId: string | null = null;
      if (isAdmin(me)) {
        hrId = await getHrApproverId();
        if (!hrId) {
          return NextResponse.json(
            { error: "No HR approver is configured." },
            { status: 409 },
          );
        }
      } else {
        hrId = me.employeeId ?? me.id;
      }
      updates.hrDecisionBy = hrId;
      updates.hrDecisionAt = now;
      updates.hrComment = parsed.data.comment ?? null;
      updates.status = parsed.data.decision === "approved" ? "approved" : "rejected";
      if (parsed.data.decision === "approved" && !loan.disbursementDate) {
        updates.disbursementDate = now;
      }
      break;
    }
    case "mark_paid": {
      if (current !== "approved") {
        return NextResponse.json(
          { error: `Installments can only be paid while status is "approved" (current: "${current}").` },
          { status: 409 },
        );
      }
      if (!(await canMarkPaid(me, { employeeId: loan.employeeId, status: current }))) {
        return NextResponse.json(
          { error: "Only HR actors can mark an installment as paid." },
          { status: 403 },
        );
      }
      const paymentRows = await db
        .select()
        .from(schema.loanPayments)
        .where(
          and(
            eq(schema.loanPayments.id, parsed.data.installmentId),
            eq(schema.loanPayments.loanId, id),
          ),
        )
        .limit(1);
      const payment = paymentRows[0];
      if (!payment) {
        return NextResponse.json(
          { error: "The installment was not found on this loan." },
          { status: 404 },
        );
      }
      if (payment.status === "paid") {
        return NextResponse.json(
          { error: "This installment has already been paid." },
          { status: 409 },
        );
      }
      const actorId = isAdmin(me) ? (await getHrApproverId()) ?? me.id : me.employeeId ?? me.id;
      await db
        .update(schema.loanPayments)
        .set({
          status: "paid",
          paidAt: now,
          paidBy: actorId,
          paymentReference: parsed.data.paymentReference,
          notes: parsed.data.notes ?? null,
          updatedAt: now,
        })
        .where(eq(schema.loanPayments.id, parsed.data.installmentId));

      // If every installment is now paid, mark the loan completed.
      const payments = await getLoanPayments(id);
      const unpaidCount = payments.filter(
        (p) => p.status === "scheduled",
      ).length;
      if (unpaidCount === 0) {
        updates.status = "completed";
      }
      break;
    }
  }

  try {
    const [updated] = await db
      .update(schema.employeeLoans)
      .set(updates)
      .where(eq(schema.employeeLoans.id, id))
      .returning();
    void recordAudit({
      entity: "employee_loan",
      entityId: id,
      action: "update",
      oldValues: snapshot(loan),
      newValues: snapshot(updated),
    });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 409 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "loans", "delete"); } catch (res) { return res as Response; }
  const { id } = await params;

  const existing = await db
    .select()
    .from(schema.employeeLoans)
    .where(eq(schema.employeeLoans.id, id))
    .limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const loan = existing[0]!;

  const [paid] = await db
    .select({ c: count() })
    .from(schema.loanPayments)
    .where(
      and(
        eq(schema.loanPayments.loanId, id),
        eq(schema.loanPayments.status, "paid"),
      ),
    );
  if ((paid?.c ?? 0) > 0) {
    return NextResponse.json(
      { error: "Cannot delete a loan that has paid installments. Cancel it instead." },
      { status: 409 },
    );
  }

  try {
    await db.delete(schema.employeeLoans).where(eq(schema.employeeLoans.id, id));
    void recordAudit({
      entity: "employee_loan",
      entityId: id,
      action: "delete",
      oldValues: snapshot(loan),
      newValues: null,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 409 },
    );
  }
}