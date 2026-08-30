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
  try { await requirePermission(user, "products", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const status = searchParams.get("status");

  const filters = [];
  if (q) {
    filters.push(
      or(
        like(schema.products.name, `%${q}%`),
        like(schema.products.sku, `%${q}%`),
        like(schema.products.category, `%${q}%`),
      ),
    );
  }
  if (status) {
    filters.push(
      eq(schema.products.status, status as "active" | "draft" | "archived"),
    );
  }

  const products = await db
    .select()
    .from(schema.products)
    .where(filters.length ? filters[0] : undefined)
    .orderBy(desc(schema.products.createdAt));

  return NextResponse.json(products);
}

const createSchema = z.object({
  name: z.string().min(1),
  sku: z.string().min(1),
  description: z.string().optional().nullable(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative().default(0),
  minStock: z.number().int().nonnegative().default(0),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  category: z.string().optional().nullable(),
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
  try {
    const [created] = await db
      .insert(schema.products)
      .values(parsed.data)
      .returning();
    void recordAudit({
      entity: "product",
      entityId: created.id,
      action: "create",
      oldValues: null,
      newValues: snapshot(created),
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Insert failed" },
      { status: 409 },
    );
  }
}
