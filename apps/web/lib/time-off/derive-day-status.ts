/**
 * Counts Mon–Fri days between two timestamps (inclusive). Holidays
 * are intentionally ignored for v1.
 */
export function countWorkingDays(start: Date | string, end: Date | string): number {
  const s = new Date(start);
  s.setHours(0, 0, 0, 0);
  const e = new Date(end);
  e.setHours(0, 0, 0, 0);
  if (e.getTime() < s.getTime()) return 0;
  let count = 0;
  for (let d = new Date(s); d.getTime() <= e.getTime(); d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return Math.max(0, count);
}

export function isWeekend(date: Date | string): boolean {
  const d = new Date(date);
  const day = d.getDay();
  return day === 0 || day === 6;
}

/** Format minutes-since-00:00 as HH:MM. */
export function minutesToHHMM(min: number | null | undefined): string {
  if (min == null) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Parse "HH:MM" into minutes since 00:00. Returns null on invalid. */
export function hhmmToMinutes(s: string | null | undefined): number | null {
  if (!s) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export type DayStatus = "on_leave" | "on_permit" | "present" | "absent" | "weekend";

export function deriveDayStatus(args: {
  date: Date;
  hasApprovedLeave: boolean;
  hasApprovedPermit: boolean;
  hasAttendanceRow: boolean;
  hasClockIn: boolean;
}): DayStatus {
  if (isWeekend(args.date)) return "weekend";
  if (args.hasApprovedLeave) return "on_leave";
  if (args.hasApprovedPermit) return "on_permit";
  if (args.hasAttendanceRow && args.hasClockIn) return "present";
  return "absent";
}
