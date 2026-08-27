"use client";

import * as React from "react";
import { Calendar, MapPin, User, Users, ExternalLink, FileText, GraduationCap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrainingStatusBadge } from "./training-status-badge";
import { ManageEnrollments, type ManageableEnrollment } from "./manage-enrollments";
import { AssignEmployeeButton } from "./assign-employee-button";
import { RequestJoinButton } from "./request-join-button";
import {
  TRAINING_CATEGORY_LABELS,
  TRAINING_LOCATION_LABELS,
} from "@/lib/training-labels";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import type { EnrollmentStatus } from "@office/db/schema";

type TrainingForDetail = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  startAt: Date;
  endAt: Date;
  location: string;
  venue: string | null;
  trainerName: string;
  trainerEmail: string | null;
  capacity: number | null;
  materialsUrl: string | null;
  prerequisites: string | null;
  status: string;
  approvedCount: number;
  pendingCount: number;
  waitlistedCount: number;
};

type MyEnrollmentSummary = {
  id: string;
  status: EnrollmentStatus;
};

export function TrainingDetailTabs({
  training,
  enrollments,
  unassignedEmployees,
  myEnrollment,
}: {
  training: TrainingForDetail;
  enrollments: ManageableEnrollment[];
  unassignedEmployees: { id: string; label: string; subLabel?: string }[];
  myEnrollment: MyEnrollmentSummary | null;
}) {
  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList aria-label="Training detail tabs">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="roster">
          Roster
          <span
            aria-label={`${enrollments.length} enrollments`}
            className="ml-1.5 inline-flex size-5 items-center justify-center rounded-full bg-background text-xs text-muted-foreground"
          >
            {enrollments.length}
          </span>
        </TabsTrigger>
        <TabsTrigger value="materials">Materials</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <DetailGrid
              items={[
                {
                  icon: Calendar,
                  label: "Starts",
                  value: formatDateTime(training.startAt),
                },
                {
                  icon: Calendar,
                  label: "Ends",
                  value: formatDateTime(training.endAt),
                },
                {
                  icon: MapPin,
                  label: "Location",
                  value:
                    training.venue ??
                    TRAINING_LOCATION_LABELS[
                      training.location as keyof typeof TRAINING_LOCATION_LABELS
                    ] ??
                    training.location,
                },
                {
                  icon: User,
                  label: "Trainer",
                  value: training.trainerName + (training.trainerEmail ? ` · ${training.trainerEmail}` : ""),
                },
                {
                  icon: GraduationCap,
                  label: "Category",
                  value:
                    TRAINING_CATEGORY_LABELS[
                      training.category as keyof typeof TRAINING_CATEGORY_LABELS
                    ] ?? training.category,
                },
                {
                  icon: Users,
                  label: "Capacity",
                  value: training.capacity
                    ? `${training.approvedCount} of ${training.capacity} confirmed${
                        training.pendingCount > 0
                          ? ` (${training.pendingCount} pending)`
                          : ""
                      }`
                    : `${training.approvedCount} confirmed${
                        training.pendingCount > 0
                          ? ` (${training.pendingCount} pending)`
                          : ""
                      }`,
                },
              ]}
            />
            {training.prerequisites && (
              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Prerequisites
                </p>
                <p className="mt-1">{training.prerequisites}</p>
              </div>
            )}
            {training.description && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Description
                </p>
                <p className="mt-1 whitespace-pre-line text-sm">
                  {training.description}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 border-t pt-4">
              <TrainingStatusBadge status={training.status as Parameters<typeof TrainingStatusBadge>[0]["status"]} />
              {(training.status === "scheduled" || training.status === "in_progress" || training.status === "draft") && (
                <div data-my-enrollment-id={myEnrollment?.id}>
                  {myEnrollment ? (
                    <RequestJoinButton
                      trainingId={training.id}
                      initialStatus={myEnrollment.status}
                      employeeId="self"
                    />
                  ) : (
                    <RequestJoinButton
                      trainingId={training.id}
                      initialStatus="none"
                      employeeId="self"
                    />
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="roster">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Roster</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {training.approvedCount} approved, {training.pendingCount} pending
                {training.waitlistedCount > 0
                  ? `, ${training.waitlistedCount} waitlisted`
                  : ""}
                .
              </p>
              {(training.status === "scheduled" ||
                training.status === "draft") && (
                <AssignEmployeeButton
                  trainingId={training.id}
                  employees={unassignedEmployees}
                />
              )}
            </div>
            <ManageEnrollments
              trainingId={training.id}
              enrollments={enrollments}
              trainingStatus={training.status}
            />
          </CardContent>
        </Card>
      </TabsContent>
      <TabsContent value="materials">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Materials</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {training.materialsUrl ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                asChild
              >
                <a
                  href={training.materialsUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <FileText aria-hidden="true" className="size-4" />
                  Open materials
                  <ExternalLink aria-hidden="true" className="size-3.5" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                No materials uploaded yet. HR can add a URL by editing the training.
              </p>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}

function DetailGrid({
  items,
}: {
  items: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; value: string }>;
}) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="flex items-start gap-2">
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {item.label}
              </dt>
              <dd className="text-sm">{item.value}</dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}
