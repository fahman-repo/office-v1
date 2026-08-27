import { db, schema } from "@/lib/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";

export type InboxScope = "manager" | "hr" | "self" | "all";

export type InboxItem = {
  kind: "permit" | "leave";
  id: string;
  employeeId: string;
  employeeName: string;
  startLabel: string;
  endLabel: string;
  summary: string;
  status: schema.LeaveRequestStatus;
  createdAt: Date;
};

/**
 * Resolves the employee ids the actor is the direct manager of.
 * For admin this returns null, meaning "no scoping".
 */
export async function getManagedEmployeeIds(actorEmployeeId: string | null) {
  if (!actorEmployeeId) return null;
  return db
    .select({ id: schema.employees.id })
    .from(schema.employees)
    .where(eq(schema.employees.managerId, actorEmployeeId));
}

/**
 * One query that returns both kinds of requests with a normalised
 * shape, so the inbox page can render them in a single table.
 */
export async function listInboxItems(args: {
  employeeIds: string[] | null;
  statuses: schema.LeaveRequestStatus[];
  hrView: boolean;
  limit?: number;
}): Promise<InboxItem[]> {
  const limit = args.limit ?? 200;
  const permits = await db
    .select({
      id: schema.permitRequests.id,
      employeeId: schema.permitRequests.employeeId,
      employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      date: schema.permitRequests.permitDate,
      type: schema.permitRequests.type,
      status: schema.permitRequests.status,
      createdAt: schema.permitRequests.createdAt,
    })
    .from(schema.permitRequests)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.permitRequests.employeeId))
    .where(
      and(
        inArray(schema.permitRequests.status, args.statuses),
        args.employeeIds ? inArray(schema.permitRequests.employeeId, args.employeeIds) : undefined,
      ),
    )
    .orderBy(desc(schema.permitRequests.createdAt))
    .limit(limit);

  const leaves = await db
    .select({
      id: schema.leaveRequests.id,
      employeeId: schema.leaveRequests.employeeId,
      employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      startDate: schema.leaveRequests.startDate,
      endDate: schema.leaveRequests.endDate,
      days: schema.leaveRequests.days,
      leaveType: schema.leaveRequests.leaveType,
      status: schema.leaveRequests.status,
      createdAt: schema.leaveRequests.createdAt,
    })
    .from(schema.leaveRequests)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.leaveRequests.employeeId))
    .where(
      and(
        inArray(schema.leaveRequests.status, args.statuses),
        args.employeeIds ? inArray(schema.leaveRequests.employeeId, args.employeeIds) : undefined,
      ),
    )
    .orderBy(desc(schema.leaveRequests.createdAt))
    .limit(limit);

  const items: InboxItem[] = [
    ...permits.map<InboxItem>((p) => ({
      kind: "permit",
      id: p.id,
      employeeId: p.employeeId,
      employeeName: p.employeeName,
      startLabel: p.date.toISOString().slice(0, 10),
      endLabel: p.date.toISOString().slice(0, 10),
      summary: p.type.replace("_", " "),
      status: p.status,
      createdAt: p.createdAt,
    })),
    ...leaves.map<InboxItem>((l) => ({
      kind: "leave",
      id: l.id,
      employeeId: l.employeeId,
      employeeName: l.employeeName,
      startLabel: l.startDate.toISOString().slice(0, 10),
      endLabel: l.endDate.toISOString().slice(0, 10),
      summary: `${l.days} day(s) · ${l.leaveType}`,
      status: l.status,
      createdAt: l.createdAt,
    })),
  ];

  items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return items;
}

export const DECIDED_STATUSES: schema.LeaveRequestStatus[] = [
  "approved",
  "rejected",
  "cancelled",
];

/** Helper for the dashboard stat cards. */
export async function countRequestsByStatus(
  employeeIds: string[] | null,
  statuses: schema.LeaveRequestStatus[],
): Promise<number> {
  const [p] = await db
    .select({ c: sql<number>`COUNT(*)` })
    .from(schema.permitRequests)
    .where(
      and(
        employeeIds && employeeIds.length
          ? inArray(schema.permitRequests.employeeId, employeeIds)
          : undefined,
        inArray(schema.permitRequests.status, statuses),
      ),
    );
  const [l] = await db
    .select({ c: sql<number>`COUNT(*)` })
    .from(schema.leaveRequests)
    .where(
      and(
        employeeIds && employeeIds.length
          ? inArray(schema.leaveRequests.employeeId, employeeIds)
          : undefined,
        inArray(schema.leaveRequests.status, statuses),
      ),
    );
  return (p?.c ?? 0) + (l?.c ?? 0);
}

export async function countOpenApprovalsForManager(managerEmployeeId: string): Promise<number> {
  const managed = await getManagedEmployeeIds(managerEmployeeId);
  if (!managed || managed.length === 0) return 0;
  return countRequestsByStatus(
    managed.map((m) => m.id),
    ["pending_manager"],
  );
}
