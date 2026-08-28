"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CalendarDays, Clock, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  KANBAN_COLUMNS,
  TASK_STATUS_LABEL,
  TASK_STATUS_VARIANT,
  PRIORITY_LABEL,
  PRIORITY_VARIANT,
} from "@/lib/work/work-labels";
import { LogTimeDialog } from "@/components/work/log-time-dialog";
import type { TaskRow, TaskStatus } from "@/lib/work/work-types";

type TaskKanbanBoardProps = {
  tasks: TaskRow[];
  canUpdate: boolean;
  canCreate: boolean;
  newTaskHref?: string;
  emptyMessage?: string;
};

const KANBAN_COLUMN_IDS = new Set<string>(KANBAN_COLUMNS);

// Columns are tall (full board height) so their geometric centers sit far
// off-screen; closestCenter therefore mis-picks the neighboring column.
// Prefer the droppable under the actual pointer (cards before their column,
// so dropping onto a card inserts at that position), and fall back to
// closestCorners for keyboard-driven drags which have no pointer position.
const kanbanCollisionDetection: CollisionDetection = (args) => {
  const probe = args.droppableRects.get("bf1c750b-d339-4a99-b537-87a36deae4e4");
  console.log(
    "[dnd-debug] ptr",
    args.pointerCoordinates?.x,
    args.pointerCoordinates?.y,
    "containers:",
    args.droppableContainers.length,
    "rects:",
    args.droppableRects.size,
    "probeRect:",
    probe ? [probe.left, probe.top, probe.right, probe.bottom].join(",") : "MISSING",
  );
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    console.log("[dnd-debug] pointer collisions", pointerCollisions.map((c) => String(c.id)));
    return [...pointerCollisions].sort(
      (a, b) =>
        Number(KANBAN_COLUMN_IDS.has(String(a.id))) -
        Number(KANBAN_COLUMN_IDS.has(String(b.id))),
    );
  }
  console.log("[dnd-debug] pointer missed, falling back to closestCorners");
  return closestCorners(args);
};

export function TaskKanbanBoard({
  tasks,
  canUpdate,
  canCreate,
  newTaskHref,
  emptyMessage = "No tasks yet.",
}: TaskKanbanBoardProps) {
  const router = useRouter();
  // Optimistic overlay: keyed by task id, each entry overrides the server
  // task while the corresponding mutation is in flight. Cleared on success
  // (via `router.refresh()` reconciling `tasks`) and on failure.
  const [optimistic, setOptimistic] = React.useState<
    Record<string, { status: TaskStatus; orderIndex: number }>
  >({});
  const [pending, startTransition] = React.useTransition();
  const [logTarget, setLogTarget] = React.useState<TaskRow | null>(null);
  const [activeId, setActiveId] = React.useState<string | null>(null);

  const effectiveTasks = React.useMemo(() => {
    if (Object.keys(optimistic).length === 0) return tasks;
    return tasks.map((t) => {
      const o = optimistic[t.id];
      if (!o) return t;
      return { ...t, status: o.status, orderIndex: o.orderIndex };
    });
  }, [tasks, optimistic]);

  const grouped = React.useMemo(() => {
    const map = new Map<TaskStatus | string, TaskRow[]>();
    for (const col of KANBAN_COLUMNS) map.set(col, []);
    for (const t of effectiveTasks) {
      const arr = map.get(t.status as TaskStatus) ?? [];
      arr.push(t);
      map.set(t.status as TaskStatus, arr);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => {
        if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
    }
    return map;
  }, [effectiveTasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  const findTask = React.useCallback(
    (id: string): TaskRow | undefined => effectiveTasks.find((t) => t.id === id),
    [effectiveTasks],
  );

  const onMove = (task: TaskRow, target: TaskStatus, orderIndex: number) => {
    if (target === task.status && task.orderIndex === orderIndex) return;

    setOptimistic((prev) => ({
      ...prev,
      [task.id]: { status: target, orderIndex },
    }));

    startTransition(async () => {
      try {
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: target, orderIndex }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Update failed");
        }
        setOptimistic((prev) => {
          const next = { ...prev };
          delete next[task.id];
          return next;
        });
        if (target !== task.status) {
          toast.success("Task moved", {
            description: `${task.title} → ${TASK_STATUS_LABEL[target]}`,
          });
        }
        router.refresh();
      } catch (err) {
        setOptimistic((prev) => {
          const next = { ...prev };
          delete next[task.id];
          return next;
        });
        toast.error("Could not move task", {
          description: err instanceof Error ? err.message : "Unknown error",
        });
      }
    });
  };

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    console.log("[dnd-debug] end over=", event.over ? String(event.over.id) : null);
    if (!canUpdate) return;
    const { active, over } = event;
    if (!over) return;
    const task = findTask(String(active.id));
    if (!task) return;
    const overId = String(over.id);
    // Two drop targets: a column root (id matches a status) or another card
    // (id is a task id, in which case we use that card's column + position).
    let targetStatus: TaskStatus | null = null;
    let targetIndex = 0;

    if ((KANBAN_COLUMNS as string[]).includes(overId)) {
      targetStatus = overId as TaskStatus;
      const col = grouped.get(targetStatus) ?? [];
      targetIndex = col.length;
    } else {
      const overTask = findTask(overId);
      if (!overTask) return;
      targetStatus = overTask.status as TaskStatus;
      const col = grouped.get(targetStatus) ?? [];
      const overIdx = col.findIndex((t) => t.id === overTask.id);
      targetIndex = overIdx >= 0 ? overIdx : col.length;
    }

    if (!targetStatus) return;
    // The PATCH endpoint will persist status + a coarse orderIndex; for
    // same-column drops we only update if the position actually changed.
    if (task.status === targetStatus) {
      const col = grouped.get(targetStatus) ?? [];
      const currentIdx = col.findIndex((t) => t.id === task.id);
      if (currentIdx === targetIndex) return;
    }
    onMove(task, targetStatus, targetIndex);
  };

  const activeTask = activeId ? findTask(activeId) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {effectiveTasks.length} total task{effectiveTasks.length === 1 ? "" : "s"} across {KANBAN_COLUMNS.length} columns.
        </p>
        {canCreate && newTaskHref && (
          <Button asChild size="sm">
            <Link href={newTaskHref}>
              <Plus aria-hidden="true" className="size-4" />
              New task
            </Link>
          </Button>
        )}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={kanbanCollisionDetection}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-3">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = grouped.get(col) ?? [];
            const totalHours = colTasks.reduce(
              (acc, t) => acc + (t.estimatedHours ?? 0),
              0,
            );
            return (
              <KanbanColumn
                key={col}
                status={col}
                totalHours={totalHours}
                canUpdate={canUpdate}
                emptyMessage={emptyMessage}
                tasks={colTasks}
                pending={pending}
                onLogTime={setLogTarget}
                onMoveButton={onMove}
              />
            );
          })}
        </div>
        <DragOverlay>
          {activeTask ? (
            <div className="rotate-1 opacity-90">
              <KanbanCardContent task={activeTask} dragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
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
    </div>
  );
}

function KanbanColumn({
  status,
  totalHours,
  canUpdate,
  emptyMessage,
  tasks,
  pending,
  onLogTime,
  onMoveButton,
}: {
  status: TaskStatus;
  totalHours: number;
  canUpdate: boolean;
  emptyMessage: string;
  tasks: TaskRow[];
  pending: boolean;
  onLogTime: (t: TaskRow) => void;
  onMoveButton: (t: TaskRow, target: TaskStatus, orderIndex: number) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: status });
  return (
    <div
      ref={setNodeRef}
      data-column={status}
      className={`flex w-72 shrink-0 flex-col rounded-lg border bg-card/50 transition-colors ${
        isOver ? "ring-2 ring-primary/60" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <Badge
            variant={TASK_STATUS_VARIANT[status] ?? "secondary"}
            className="capitalize"
          >
            {TASK_STATUS_LABEL[status] ?? status}
          </Badge>
          <span className="text-xs text-muted-foreground">{tasks.length}</span>
        </div>
        <span className="text-xs text-muted-foreground">{totalHours}h est.</span>
      </div>
      <div className="flex min-h-[60px] flex-col gap-2 p-2">
        {tasks.length === 0 && (
          <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
            {emptyMessage}
          </p>
        )}
        {tasks.map((t) => (
          <DraggableCard
            key={t.id}
            task={t}
            canUpdate={canUpdate}
            pending={pending}
            onLogTime={onLogTime}
            onMoveButton={onMoveButton}
          />
        ))}
      </div>
    </div>
  );
}

function DraggableCard({
  task,
  canUpdate,
  pending,
  onLogTime,
  onMoveButton,
}: {
  task: TaskRow;
  canUpdate: boolean;
  pending: boolean;
  onLogTime: (t: TaskRow) => void;
  onMoveButton: (t: TaskRow, target: TaskStatus, orderIndex: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: task.id,
    disabled: !canUpdate,
  });
  // Register the card itself as a drop target so onDragEnd can resolve
  // insert-at-position when dropping onto another card.
  const {
    setNodeRef: setDropRef,
    isOver: isOverCard,
  } = useDroppable({ id: task.id, disabled: !canUpdate });
  const setRefs = React.useCallback(
    (el: HTMLElement | null) => {
      setDragRef(el);
      setDropRef(el);
    },
    [setDragRef, setDropRef],
  );
  // dnd-kit's useDraggable assigns aria-describedby to an internal
  // auto-incremented ID ("DndDescribedBy-N") which mismatches between
  // server and client renders. Replace it with a stable, per-card
  // React useId() that points at our own hidden description.
  const reactId = React.useId();
  const descriptionId = `${reactId}-dnd-description`;
  const { "aria-describedby": _describedBy, ...restAttributes } = attributes;
  void _describedBy;
  return (
    <article
      ref={setRefs}
      data-task-id={task.id}
      style={isDragging ? { opacity: 0.4 } : undefined}
      className={`rounded-md border bg-background p-3 shadow-sm transition-shadow hover:shadow touch-none ${
        isOverCard && !isDragging ? "ring-2 ring-primary/60" : ""
      }`}
      aria-describedby={canUpdate ? descriptionId : undefined}
      {...restAttributes}
      {...listeners}
    >
      <KanbanCardContent
        task={task}
        pending={pending}
        canUpdate={canUpdate}
        onLogTime={onLogTime}
        onMoveButton={onMoveButton}
      />
      {canUpdate && (
        <span id={descriptionId} className="sr-only">
          Press space or enter to start dragging, then use arrow keys to move.
          Press space or enter again to drop. Press escape to cancel.
        </span>
      )}
    </article>
  );
}

function KanbanCardContent({
  task,
  dragging,
  pending,
  canUpdate,
  onLogTime,
  onMoveButton,
}: {
  task: TaskRow;
  dragging?: boolean;
  pending?: boolean;
  canUpdate?: boolean;
  onLogTime?: (t: TaskRow) => void;
  onMoveButton?: (t: TaskRow, target: TaskStatus, orderIndex: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Link
        href={`/dashboard/work/projects/${task.projectId}`}
        className="group block"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-medium group-hover:underline">
          {task.title}
        </p>
        <p className="text-xs text-muted-foreground">
          {task.taskNumber} · {task.projectCode}
        </p>
      </Link>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge
          variant={PRIORITY_VARIANT[task.priority] ?? "secondary"}
          className="capitalize"
        >
          {PRIORITY_LABEL[task.priority] ?? task.priority}
        </Badge>
        {task.dueDate && (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays aria-hidden="true" className="size-3" />
            {new Date(task.dueDate).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        )}
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Clock aria-hidden="true" className="size-3" />
          {task.loggedHours} / {task.estimatedHours}h
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-muted-foreground">
          {task.assigneeName ?? "Unassigned"}
        </span>
        {canUpdate && onLogTime && onMoveButton && (
          <div className="flex items-center gap-1">
            {KANBAN_COLUMNS.filter((c) => c !== task.status)
              .slice(0, 2)
              .map((target) => (
                <Button
                  key={target}
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveButton(task, target, 0);
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="h-6 px-2 text-xs"
                >
                  → {TASK_STATUS_LABEL[target] ?? target}
                </Button>
              ))}
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={(e) => {
                e.stopPropagation();
                onLogTime(task);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="h-6 px-2 text-xs"
            >
              Log
            </Button>
          </div>
        )}
      </div>
      {dragging && (
        <span className="sr-only">Dragging {task.title}</span>
      )}
    </div>
  );
}
