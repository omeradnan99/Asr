import type { Timeline, Window } from "./types";
import { formatCompact, formatRange, mod } from "./time";

// A wrapped window can intersect on either side of midnight.
function intersects(a: Window, b: Window) {
  return [-1440, 0, 1440].some(
    (offset) => a.start < b.end + offset && a.end > b.start + offset,
  );
}

export function compareDays(before: Timeline, after: Timeline) {
  const overlap = (day: Timeline) =>
    day.segments.reduce(
      (n, s) => (s.kind === "conflict" ? n + s.duration : n),
      0,
    );
  const saved = overlap(before) - overlap(after);
  if (saved > 0)
    return {
      heading: "Less time in conflict",
      value: formatCompact(saved),
      detail: `Overlapping time falls from ${formatCompact(overlap(before))} to ${formatCompact(overlap(after))}.`,
    };
  const original = before.windows.filter((w) => w.meaningful);
  const proposed = after.windows.filter((w) => w.meaningful);
  // Only compare like for like. A merge or split has no unique previous duration.
  const [best] = proposed
    .flatMap((next) => {
      const matches = original.filter((w) => intersects(w, next));
      if (
        matches.length !== 1 ||
        proposed.filter((w) => intersects(matches[0], w)).length !== 1
      )
        return [];
      const previous = matches[0];
      const gain = next.duration - previous.duration;
      return gain > 0 ? [{ previous, next, gain }] : [];
    })
    .sort((a, b) => b.gain - a.gain);
  if (best) {
    const { previous, next, gain } = best;
    const hour = mod(next.start + next.duration / 2) / 60;
    const period =
      hour < 5 || hour >= 22
        ? "night"
        : hour < 12
          ? "morning"
          : hour < 18
            ? "afternoon"
            : "evening";
    return {
      heading: `A longer ${period} opening`,
      value: `+${formatCompact(gain)}`,
      detail: `${formatCompact(previous.duration)} → ${formatCompact(next.duration)}`,
      ranges: `${formatRange(previous.start, previous.end)} → ${formatRange(next.start, next.end)}`,
    };
  }
  const [changed] = proposed
    .filter(
      (w) => !original.some((o) => o.start === w.start && o.end === w.end),
    )
    .sort((a, b) => b.duration - a.duration);
  if (changed)
    return {
      heading: "A new opening",
      value: formatCompact(changed.duration),
      detail: formatRange(changed.start, changed.end),
    };
  return {
    heading: "A different arrangement",
    value: formatCompact(after.meaningfulMinutes),
    detail: "Total open time in your proposed day.",
  };
}
