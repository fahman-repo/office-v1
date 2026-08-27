import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";
import { getCurrentUser } from "@/lib/session";
import { isAdmin } from "@/lib/time-off/permissions";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  employeeId: z.string().min(1),
  leaveType: z.enum(["annual", "unpaid", "sick"]),
  year: z.number().int().min(2000).max(2100),
  quotaDays: z.number().nonnegative(),
  usedDays: z.number().nonnegative().default(0),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "time_off", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");
  const year = searchParams.get("year");
  const conditions = [];
  if (employeeId) conditions.push(eq(schema.leaveBalances.employeeId, employeeId));
  if (year) conditions.push(eq(schema.leaveBalances.year, Number(year)));
  const rows = await db
    .select()
    .from(schema.leaveBalances)
    .where(conditions.length ? and(...conditions) : undefined);
  return NextResponse.json(rows);
}

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  const actor = await getCurrentUser();
  if (!actor) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!isAdmin(actor)) {
    return NextResponse.json(
      { error: "Only admins can set leave balances" },
      { status: 403 },
    );
  }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  try {
    const [created] = await db
      .insert(schema.leaveBalances)
      .values(parsed.data)
      .returning();
    void recordAudit({
      entity: "leave_balance",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created as Record<string, unknown>),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 500 },
    );
  }
}
