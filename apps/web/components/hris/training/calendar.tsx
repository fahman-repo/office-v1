"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CalendarEvent = {
  id: string;
  title: string;
  date: Date;
  endDate?: Date;
  status: string;
  href?: string;
  category?: string;
};

type CalendarProps = {
  events: CalendarEvent[];
  /** Currently focused month. Uncontrolled by default. */
  initialMonth?: Date;
  /** Called when the user clicks an event chip. */
  onSelectEvent?: (event: CalendarEvent) => void;
  /** Called when the user navigates to a new month. */
  onMonthChange?: (month: Date) => void;
  className?: string;
};

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}
function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function monthLabel(d: Date) {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

const STATUS_DOT: Record<string, string> = {
  draft: "bg-muted-foreground/40",
  scheduled: "bg-blue-500",
  in_progress: "bg-amber-500",
  completed: "bg-emerald-500",
  cancelled: "bg-muted-foreground/30",
};

export function Calendar({
  events,
  initialMonth,
  onSelectEvent,
  onMonthChange,
  className,
}: CalendarProps) {
  const [month, setMonth] = React.useState<Date>(
    startOfMonth(initialMonth ?? new Date()),
  );

  React.useEffect(() => {
    onMonthChange?.(month);
  }, [month, onMonthChange]);

  const firstDay = startOfMonth(month);
  const lastDay = endOfMonth(month);
  // ISO weekday: 1 = Monday. We render Monday-first weeks.
  const firstWeekday = ((firstDay.getDay() + 6) % 7);
  const daysInMonth = lastDay.getDate();

  const cells: Array<{ date: Date; inMonth: boolean }> = [];
  // Lead-in days from previous month
  for (let i = 0; i < firstWeekday; i++) {
    const d = new Date(firstDay);
    d.setDate(d.getDate() - (firstWeekday - i));
    cells.push({ date: d, inMonth: false });
  }
  for (let i = 1; i <= daysInMonth; i++) {
    cells.push({
      date: new Date(month.getFullYear(), month.getMonth(), i),
      inMonth: true,
    });
  }
  // Pad to full weeks
  while (cells.length % 7 !== 0) {
    const d = new Date(cells[cells.length - 1]!.date);
    d.setDate(d.getDate() + 1);
    cells.push({ date: d, inMonth: false });
  }
  // Always render 6 weeks (42 cells) so the layout is stable
  while (cells.length < 42) {
    const d = new Date(cells[cells.length - 1]!.date);
    d.setDate(d.getDate() + 1);
    cells.push({ date: d, inMonth: false });
  }

  const today = startOfDay(new Date());
  const eventsByDay = React.useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const start = startOfDay(ev.date);
      const end = ev.endDate ? startOfDay(ev.endDate) : start;
      const cursor = new Date(start);
      while (cursor.getTime() <= end.getTime()) {
        const key = cursor.toISOString().slice(0, 10);
        const arr = map.get(key) ?? [];
        arr.push(ev);
        map.set(key, arr);
        cursor.setDate(cursor.getDate() + 1);
      }
    }
    return map;
  }, [events]);

  function goPrev() {
    setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
  }
  function goNext() {
    setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  }
  function goToday() {
    setMonth(startOfMonth(new Date()));
  }

  return (
    <div
      className={cn(
        "rounded-lg border bg-card text-card-foreground shadow-sm",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b p-3">
        <h2 className="text-base font-semibold">
          {monthLabel(month)}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={goToday}
            aria-label="Jump to today"
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Today</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={goPrev}
            aria-label="Previous month"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={goNext}
            aria-label="Next month"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <div
        role="grid"
        aria-label={`${monthLabel(month)} calendar`}
        className="grid grid-cols-7 border-b bg-muted/30 text-xs font-medium uppercase tracking-wide text-muted-foreground"
      >
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            role="columnheader"
            className="border-r px-2 py-2 last:border-r-0"
          >
            <span aria-hidden="true">{label}</span>
            <span className="sr-only">{label}day</span>
          </div>
        ))}
      </div>
      <div
        role="rowgroup"
        className="grid grid-cols-7"
      >
        {cells.map((cell, i) => {
          const dayEvents = eventsByDay.get(cell.date.toISOString().slice(0, 10)) ?? [];
          const isToday = isSameDay(cell.date, today);
          return (
            <div
              key={i}
              role="gridcell"
              aria-label={`${cell.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}, ${dayEvents.length} training${dayEvents.length === 1 ? "" : "s"}`}
              className={cn(
                "min-h-24 border-b border-r p-1.5 text-xs last:border-r-0",
                !cell.inMonth && "bg-muted/20 text-muted-foreground",
              )}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded-full text-sm",
                    isToday && "bg-primary font-semibold text-primary-foreground",
                    !isToday && cell.inMonth && "font-medium text-foreground",
                  )}
                >
                  {cell.date.getDate()}
                </span>
              </div>
              <ul className="space-y-0.5">
                {dayEvents.slice(0, 3).map((ev) => (
                  <li key={ev.id}>
                    {onSelectEvent || ev.href ? (
                      <a
                        href={ev.href ?? "#"}
                        onClick={(e) => {
                          if (onSelectEvent) {
                            e.preventDefault();
                            onSelectEvent(ev);
                          }
                        }}
                        className={cn(
                          "block truncate rounded-sm px-1.5 py-1 text-[11px] font-medium text-foreground",
                          "hover:bg-accent hover:text-accent-foreground",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mr-1 inline-block size-1.5 rounded-full align-middle",
                            STATUS_DOT[ev.status] ?? "bg-muted-foreground/40",
                          )}
                        />
                        {ev.title}
                      </a>
                    ) : (
                      <span
                        className={cn(
                          "block truncate rounded-sm px-1.5 py-1 text-[11px] font-medium",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mr-1 inline-block size-1.5 rounded-full align-middle",
                            STATUS_DOT[ev.status] ?? "bg-muted-foreground/40",
                          )}
                        />
                        {ev.title}
                      </span>
                    )}
                  </li>
                ))}
                {dayEvents.length > 3 && (
                  <li className="text-[10px] text-muted-foreground">
                    +{dayEvents.length - 3} more
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
