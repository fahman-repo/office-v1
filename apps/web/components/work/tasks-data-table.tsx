"use client";

import * as React from "react";
import { DataTable } from "@/components/data-table/data-table";
import {
  createTaskColumns,
  type TaskRow,
} from "@/components/data-table/columns/tasks-columns";
import { LogTimeDialog } from "@/components/work/log-time-dialog";

type TasksDataTableProps = {
  rows: TaskRow[];
  canUpdate: boolean;
  canDelete: boolean;
};

export function TasksDataTable({ rows, canUpdate, canDelete }: TasksDataTableProps) {
  const [logTarget, setLogTarget] = React.useState<TaskRow | null>(null);
  return (
    <>
      <DataTable
        columns={createTaskColumns({
          canUpdate,
          canDelete,
          onLogTime: canUpdate ? (t) => setLogTarget(t) : undefined,
        })}
        data={rows}
        searchKey="title"
        searchPlaceholder="Search tasks…"
        emptyState={{
          title: "No tasks yet",
          description: "Create tasks from a project page to start tracking work.",
        }}
      />
      {logTarget && (
        <LogTimeDialog
          taskId={logTarget.id}
          taskTitle={logTarget.title}
          open={!!logTarget}
          onOpenChange={(open) => {
            if (!open) setLogTarget(null);
          }}
        />
      )}
    </>
  );
}
