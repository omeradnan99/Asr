import { formatDuration, formatTime, mod, spanMinutes } from "./time";
import { DAY, type Timeline, type Commitment, type Interval } from "./types";
import { isPrayerActivity } from "./activities";

export interface Opening extends Interval {
  label: string;
  segmentStart: number;
}
const display = (name: string) =>
  name === "Sleep"
    ? "bed"
    : name === "Commute"
      ? "travel"
      : name === "Midday Nap"
        ? "your nap"
        : name === "Workout"
          ? "your workout"
          : name;

function describe(start: number, end: number, items: Commitment[]) {
  const left = items
    .filter((c) => c.end === start)
    .sort(
      (a, b) =>
        Number(isPrayerActivity(b.name)) - Number(isPrayerActivity(a.name)),
    )[0];
  const right = items.find((c) => c.start === end);
  if (right?.name === "Sleep") return "Before bed";
  if (left && left.name !== "Sleep") return `After ${display(left.name)}`;
  if (right) return `Before ${display(right.name)}`;
  if (start === 0 && end === DAY) return "All day";
  return start < 720 ? "Morning" : start < 1020 ? "Afternoon" : "Evening";
}

/** Split recurring windows at the calendar boundary. Count the remaining
 * portion of an eligible break even when less than the minimum is left. */
export function todayOpenings(
  timeline: Timeline,
  items: Commitment[],
  now: number,
) {
  const earlier: Opening[] = [],
    upcoming: Opening[] = [];
  for (const w of timeline.windows) {
    if (!w.meaningful) continue;
    const parts = [[w.start, Math.min(w.end, DAY)]];
    if (w.end > DAY) parts.push([0, w.end - DAY]);
    for (const [start, end] of parts) {
      const row = {
        start,
        end,
        segmentStart: w.start,
        label: describe(start, end, items),
      };
      if (end <= now) earlier.push(row);
      else upcoming.push({ ...row, start: Math.max(start, now) });
    }
  }
  const order = (a: Opening, b: Opening) => a.start - b.start;
  return {
    earlier: earlier.sort(order),
    upcoming: upcoming.sort(order),
    remaining: upcoming.reduce((n, w) => n + w.end - w.start, 0),
  };
}

export function liveStatus(items: Commitment[], now: number) {
  const current = items.filter(
    (c) => mod(now - c.start) < spanMinutes(c.start, c.end),
  );
  const marker = items.find((c) => c.start === now && c.end === now);
  const next = items
    .filter((c) => c.start > now)
    .sort((a, b) => a.start - b.start)[0];
  const until = next
    ? `${formatDuration(next.start - now)} until ${display(next.name)} · ${formatTime(next.start)}`
    : "No more plans today";
  if (marker) return { title: `${marker.name} now`, detail: until };
  if (!current.length) return { title: "You’re free now", detail: until };
  const end = Math.min(
    ...current.map((c) => (c.end <= now ? c.end + DAY : c.end)),
  );
  const title = current.map((c) => c.name).join(" & ");
  if (next && next.start <= end && next.start - now <= 30)
    return { title, detail: until };
  return {
    title,
    detail: `Until ${formatTime(end)}${end < DAY && (!next || next.start > end) ? " · Free time next" : ""}`,
  };
}

export function fitsOpening(
  start: number,
  end: number,
  from: number,
  to: number,
) {
  const duration = spanMinutes(start, end);
  return (
    duration > 0 &&
    mod(start - from) + duration <= (from === to ? DAY : spanMinutes(from, to))
  );
}
