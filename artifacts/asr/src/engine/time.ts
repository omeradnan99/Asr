import { DAY, type Commitment, type Interval } from "./types";

export function mod(n: number, m = DAY): number {
  return ((n % m) + m) % m;
}

/** Duration of a start/end pair in a recurring day. Equal times are not a valid commitment. */
export function spanMinutes(start: number, end: number): number {
  if (!isValidMinute(start) || !isValidMinute(end) || start === end) return 0;
  return end > start ? end - start : end + DAY - start;
}

export function isValidMinute(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n < DAY;
}

/** Parse "HH:MM" (24h) to minutes after midnight, or null when invalid. */
export function parseClock(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function toClock(minutes: number): string {
  const t = mod(Math.round(minutes));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** "5:30 AM" */
export function formatTime(minutes: number): string {
  const t = mod(Math.round(minutes));
  const h24 = Math.floor(t / 60);
  const m = t % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
}

/** Compact margin time: "5:15", "12:45", or with AM/PM when requested ("12:00 AM", "12:45 PM"). */
export function formatMarginTime(minutes: number, showMeridiem = false): string {
  const t = mod(Math.round(minutes));
  const h24 = Math.floor(t / 60);
  const m = t % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  const clock = `${h}:${String(m).padStart(2, "0")}`;
  return showMeridiem ? `${clock} ${h24 < 12 ? "AM" : "PM"}` : clock;
}

/** "5:30–6:15 AM" or "11:00 PM–1:00 AM" */
export function formatRange(start: number, end: number): string {
  const s = formatTime(start);
  const e = formatTime(end);
  const sp = s.split(" ");
  const ep = e.split(" ");
  return sp[1] === ep[1] ? `${sp[0]}–${e}` : `${s}–${e}`;
}

/** "1 hour 30 minutes", "45 minutes", "1 hour" */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} ${h === 1 ? "hour" : "hours"}`);
  if (m || !h) parts.push(`${m} ${m === 1 ? "minute" : "minutes"}`);
  return parts.join(" ");
}

/** "3h 45m" */
export function formatCompact(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
}

/** Split a start/end pair into intervals within [0, 1440). */
export function toIntervals(start: number, end: number): Interval[] {
  if (spanMinutes(start, end) === 0) return [];
  if (end > start) return [{ start, end }];
  const out: Interval[] = [{ start, end: DAY }];
  if (end > 0) out.push({ start: 0, end });
  return out;
}

export function commitmentIntervals(c: Pick<Commitment, "start" | "end">): Interval[] {
  return toIntervals(c.start, c.end);
}

/** Merge overlapping or adjacent intervals. */
export function unionIntervals(intervals: Interval[]): Interval[] {
  const sorted = intervals
    .filter((i) => i.end > i.start)
    .map((i) => ({ ...i }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push(i);
  }
  return out;
}

export function totalMinutes(intervals: Interval[]): number {
  return intervals.reduce((sum, i) => sum + (i.end - i.start), 0);
}

export function complement(intervals: Interval[]): Interval[] {
  const merged = unionIntervals(intervals);
  const out: Interval[] = [];
  let cursor = 0;
  for (const i of merged) {
    if (i.start > cursor) out.push({ start: cursor, end: i.start });
    cursor = Math.max(cursor, i.end);
  }
  if (cursor < DAY) out.push({ start: cursor, end: DAY });
  return out;
}

export function overlapMinutes(a: Interval[], b: Interval[]): number {
  let total = 0;
  for (const x of a) {
    for (const y of b) {
      total += Math.max(0, Math.min(x.end, y.end) - Math.max(x.start, y.start));
    }
  }
  return total;
}
