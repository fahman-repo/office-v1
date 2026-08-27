import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { and, desc, eq, gte, lte, like, or } from "drizzle-orm";
import { z } from "zod";
import { AUDIT_ACTIONS } from "@/lib/audit";
import { requireUser, requirePermission } from "@/lib/api-guard";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  entity: z.string().min(1).optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  actor: z.string().min(1).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  q: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function GET(request: Request) {
  let user;
  try { user = await requireUser(); } catch (res) { return res as Response; }
  try { await requirePermission(user, "audit_logs", "view"); } catch (res) { return res as Response; }
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { entity, action, actor, dateFrom, dateTo, q, limit } = parsed.data;

  const filters = [];
  if (entity) filters.push(eq(schema.auditLogs.entity, entity));
  if (action) filters.push(eq(schema.auditLogs.action, action));
  if (actor) filters.push(like(schema.auditLogs.actorName, `%${actor}%`));
  if (dateFrom) filters.push(gte(schema.auditLogs.createdAt, new Date(dateFrom)));
  if (dateTo) filters.push(lte(schema.auditLogs.createdAt, new Date(dateTo)));
  if (q) {
    filters.push(
      or(
        like(schema.auditLogs.entity, `%${q}%`),
        like(schema.auditLogs.entityId, `%${q}%`),
        like(schema.auditLogs.actorName, `%${q}%`),
      ),
    );
  }

  const rows = await db
    .select({
      id: schema.auditLogs.id,
      entity: schema.auditLogs.entity,
      entityId: schema.auditLogs.entityId,
      action: schema.auditLogs.action,
      actorId: schema.auditLogs.actorId,
      actorName: schema.auditLogs.actorName,
      actorEmail: schema.auditLogs.actorEmail,
      createdAt: schema.auditLogs.createdAt,
    })
    .from(schema.auditLogs)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(limit);

  return NextResponse.json(rows);
}
