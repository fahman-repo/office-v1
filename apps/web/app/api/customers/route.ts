import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { desc, like, or, eq } from "drizzle-orm";
import { z } from "zod";
import { recordAudit, snapshot } from "@/lib/audit";
import { requireUser, requireRole, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "customers", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const status = searchParams.get("status");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.customers.name, `%${q}%`),
        like(schema.customers.email, `%${q}%`),
        like(schema.customers.company, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(eq(schema.customers.status, status as "active" | "inactive" | "churned"));
  }

  const customers = await db
    .select()
    .from(schema.customers)
    .where(filters.length ? filters[0] : undefined)
    .orderBy(desc(schema.customers.createdAt));

  return NextResponse.json(customers);
}

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  company: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  status: z.enum(["active", "inactive", "churned"]).default("active"),
});

export async function POST(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { requireRole(user, "admin"); } catch (res) { return res as Response; }
  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const [created] = await db
    .insert(schema.customers)
    .values(parsed.data)
    .returning();
  void recordAudit({
    entity: "customer",
    entityId: created.id,
    action: "create",
    oldValues: null,
    newValues: snapshot(created),
  });
  return NextResponse.json(created, { status: 201 });
}
