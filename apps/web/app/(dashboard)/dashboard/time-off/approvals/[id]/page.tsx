import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { ArrowLeft, Calendar, User } from "lucide-react";
import { db, schema } from "@/lib/db";
import { getCurrentEmployee, getCurrentUser } from "@/lib/session";
import { canHrActOn, canManagerActOn, getActorIsHr, isAdmin } from "@/lib/time-off/permissions";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { minutesToHHMM } from "@/lib/time-off/derive-day-status";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ApprovalActions } from "@/components/time-off/approval-actions";
import { CancelButton } from "@/components/time-off/cancel-button";
import { RequestStatusBadge } from "@/components/time-off/request-status-badge";

export const dynamic = "force-dynamic";

type Kind = "permit" | "leave";

type DecisionMeta = {
  actorName: string | null;
  at: Date | null;
  comment: string | null;
};

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { id } = await params;
  const { kind: kindParam } = await searchParams;
  const kind: Kind = kindParam === "leave" ? "leave" : "permit";
  const actor = await getCurrentUser();
  const me = await getCurrentEmployee(actor);
  const admin = isAdmin(actor);
  const isHr = await getActorIsHr(actor);

  if (kind === "permit") {
    const row = await db
      .select({
        request: schema.permitRequests,
        employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        employeeEmail: schema.employees.email,
        managerId: schema.employees.managerId,
      })
      .from(schema.permitRequests)
      .innerJoin(schema.employees, eq(schema.employees.id, schema.permitRequests.employeeId))
      .where(eq(schema.permitRequests.id, id))
      .get();
    if (!row) notFound();

    const request = row.request;
    const isRequester = me?.id === request.employeeId;
    const managerAllowed = canManagerActOn(actor, request, row.managerId);
    const hrAllowed = await canHrActOn(actor, request);
    const myTurn = managerAllowed || hrAllowed;

    const managerMeta: DecisionMeta = {
      actorName: null,
      at: request.managerDecisionAt ?? null,
      comment: request.managerComment ?? null,
    };
    if (request.managerDecisionBy) {
      const emp = await db
        .select({
          name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        })
        .from(schema.employees)
        .where(eq(schema.employees.id, request.managerDecisionBy))
        .get();
      managerMeta.actorName = emp?.name ?? null;
    }
    const hrMeta: DecisionMeta = {
      actorName: null,
      at: request.hrDecisionAt ?? null,
      comment: request.hrComment ?? null,
    };
    if (request.hrDecisionBy) {
      const emp = await db
        .select({
          name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
        })
        .from(schema.employees)
        .where(eq(schema.employees.id, request.hrDecisionBy))
        .get();
      hrMeta.actorName = emp?.name ?? null;
    }

    return (
      <DetailShell
        kind={kind}
        title={`Permit · ${request.type.replace("_", " ")}`}
        requesterName={row.employeeName}
        requesterEmail={row.employeeEmail}
        status={request.status}
        myTurn={myTurn}
        isRequester={isRequester}
        backHref="/dashboard/time-off"
      >
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Field label="Date">{formatDate(request.permitDate)}</Field>
            <Field label="Time">
              {request.startMinutes == null && request.endMinutes == null
                ? "All day"
                : `${minutesToHHMM(request.startMinutes)} – ${minutesToHHMM(request.endMinutes)}`}
            </Field>
            <Field label="Type" className="capitalize">
              {request.type.replace("_", " ")}
            </Field>
            <Field label="Reason">{request.reason ?? "—"}</Field>
            <Field label="Submitted">{formatRelativeTime(request.createdAt)}</Field>
          </CardContent>
        </Card>
        <DecisionTimeline
          status={request.status}
          managerMeta={managerMeta}
          hrMeta={hrMeta}
        />
        {myTurn ? (
          <ApprovalActions
            kind={kind}
            id={request.id}
            status={request.status}
            canAct={myTurn}
          />
        ) : isRequester && request.status === "pending_manager" ? (
          <CancelButton kind={kind} id={request.id} />
        ) : null}
      </DetailShell>
    );
  }

  // kind === "leave"
  const row = await db
    .select({
      request: schema.leaveRequests,
      employeeName: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      employeeEmail: schema.employees.email,
      managerId: schema.employees.managerId,
    })
    .from(schema.leaveRequests)
    .innerJoin(schema.employees, eq(schema.employees.id, schema.leaveRequests.employeeId))
    .where(eq(schema.leaveRequests.id, id))
    .get();
  if (!row) notFound();

  const request = row.request;
  const isRequester = me?.id === request.employeeId;
  const managerAllowed = canManagerActOn(actor, request, row.managerId);
  const hrAllowed = await canHrActOn(actor, request);
  const myTurn = managerAllowed || hrAllowed;

  const managerMeta: DecisionMeta = {
    actorName: null,
    at: request.managerDecisionAt ?? null,
    comment: request.managerComment ?? null,
  };
  if (request.managerDecisionBy) {
    const emp = await db
      .select({
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      })
      .from(schema.employees)
      .where(eq(schema.employees.id, request.managerDecisionBy))
      .get();
    managerMeta.actorName = emp?.name ?? null;
  }
  const hrMeta: DecisionMeta = {
    actorName: null,
    at: request.hrDecisionAt ?? null,
    comment: request.hrComment ?? null,
  };
  if (request.hrDecisionBy) {
    const emp = await db
      .select({
        name: sql<string>`${schema.employees.firstName} || ' ' || ${schema.employees.lastName}`,
      })
      .from(schema.employees)
      .where(eq(schema.employees.id, request.hrDecisionBy))
      .get();
    hrMeta.actorName = emp?.name ?? null;
  }

  return (
    <DetailShell
      kind={kind}
      title={`Leave · ${request.leaveType}`}
      requesterName={row.employeeName}
      requesterEmail={row.employeeEmail}
      status={request.status}
      myTurn={myTurn}
      isRequester={isRequester}
      backHref="/dashboard/time-off"
    >
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Period">
            {formatDate(request.startDate)} – {formatDate(request.endDate)}
          </Field>
          <Field label="Days">{request.days}</Field>
          <Field label="Type" className="capitalize">
            {request.leaveType}
          </Field>
          <Field label="Reason">{request.reason ?? "—"}</Field>
          <Field label="Submitted">{formatRelativeTime(request.createdAt)}</Field>
        </CardContent>
      </Card>
      <DecisionTimeline
        status={request.status}
        managerMeta={managerMeta}
        hrMeta={hrMeta}
      />
      {myTurn ? (
        <ApprovalActions
          kind={kind}
          id={request.id}
          status={request.status}
          canAct={myTurn}
        />
      ) : isRequester && request.status === "pending_manager" ? (
        <CancelButton kind={kind} id={request.id} />
      ) : null}
    </DetailShell>
  );
}

function DetailShell({
  kind,
  title,
  requesterName,
  requesterEmail,
  status,
  myTurn,
  isRequester,
  backHref,
  children,
}: {
  kind: Kind;
  title: string;
  requesterName: string;
  requesterEmail: string;
  status: string;
  myTurn: boolean;
  isRequester: boolean;
  backHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="enter-up mx-auto max-w-3xl space-y-4">
      <div>
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back
        </Link>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight capitalize focus:outline-none"
          >
            {title}
          </h1>
          <p className="text-muted-foreground text-sm">
            Requested by <span className="font-medium">{requesterName}</span> ({requesterEmail})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RequestStatusBadge status={status} />
          {myTurn && (
            <Badge variant="info">Your turn</Badge>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}

function DecisionTimeline({
  status,
  managerMeta,
  hrMeta,
}: {
  status: string;
  managerMeta: DecisionMeta;
  hrMeta: DecisionMeta;
}) {
  const steps: Array<{ key: string; label: string; meta: DecisionMeta; reached: boolean }> = [
    {
      key: "manager",
      label: "Direct manager",
      meta: managerMeta,
      reached: managerMeta.at != null,
    },
    {
      key: "hr",
      label: "HR",
      meta: hrMeta,
      reached: hrMeta.at != null,
    },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Approval timeline</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="space-y-3">
          {steps.map((s) => {
            const tone = s.reached
              ? status === "rejected" && s.key === "manager" && !steps[1]!.reached
                ? "destructive"
                : "success"
              : status === "pending_manager" && s.key === "manager"
                ? "warning"
                : status === "pending_hr" && s.key === "hr"
                  ? "info"
                  : "muted";
            return (
              <li key={s.key} className="flex items-start gap-3">
                <span
                  className={
                    tone === "success"
                      ? "mt-1 size-2 shrink-0 rounded-full bg-emerald-500"
                      : tone === "destructive"
                        ? "mt-1 size-2 shrink-0 rounded-full bg-rose-500"
                        : tone === "warning"
                          ? "mt-1 size-2 shrink-0 rounded-full bg-amber-500"
                          : tone === "info"
                            ? "mt-1 size-2 shrink-0 rounded-full bg-blue-500"
                            : "mt-1 size-2 shrink-0 rounded-full bg-muted"
                  }
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {s.label}
                    {s.reached && s.meta.actorName ? ` · ${s.meta.actorName}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.meta.at
                      ? `${formatRelativeTime(s.meta.at)} · ${formatDate(s.meta.at)}`
                      : s.key === "manager" && status === "pending_manager"
                        ? "Waiting on direct manager"
                        : s.key === "hr" && status === "pending_hr"
                          ? "Waiting on HR"
                          : "Not reached"}
                  </p>
                  {s.meta.comment && (
                    <p className="mt-1 text-sm">“{s.meta.comment}”</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
