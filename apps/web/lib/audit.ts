import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { AUDIT_ACTIONS, type AuditAction } from "@/lib/audit-types";

export { AUDIT_ACTIONS, type AuditAction };

export type RecordAuditInput = {
  entity: string;
  entityId: string;
  action: AuditAction;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
};

/**
 * Writes one audit-log row. NEVER throws — a failed audit must never mask
 * a successful mutation. Failures are logged to stderr.
 *
 * Snapshot convention:
 *   create → oldValues = null,  newValues = <created row>
 *   update → both populated
 *   delete → oldValues = <deleted row>,  newValues = null
 */
export async function recordAudit(input: RecordAuditInput): Promise<void> {
  try {
    const actor = await getCurrentUser();
    if (!actor) return;

    await db.insert(schema.auditLogs).values({
      entity: input.entity,
      entityId: input.entityId,
      action: input.action,
      oldValues: input.oldValues,
      newValues: input.newValues,
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
    });
  } catch (err) {
    console.error("[audit] failed to write log row", err);
  }
}

export function snapshot<T extends Record<string, unknown>>(
  row: T,
): Record<string, unknown> {
  return { ...row };
}
