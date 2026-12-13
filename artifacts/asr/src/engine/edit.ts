import { mod, spanMinutes } from "./time";
import type { Commitment } from "./types";

/** A guided workday can have several pieces. Only its outer edges have a commute. */
function commuteEdges(day: Commitment[], work: Commitment) {
  const pieces = day.filter(
    (c) => (c.name === "Work" || c.name === "School") && /^q-work(-\d+)?$/.test(c.id),
  );
  const guided = pieces.some((c) => c.id === work.id);
  const start = guided ? pieces[0].start : work.start;
  const end = guided ? pieces[pieces.length - 1].end : work.end;
  const toId = guided ? "q-commute-to" : `commute-to-${work.id}`;
  const fromId = guided ? "q-commute-from" : `commute-from-${work.id}`;
  const to = day.find((c) => c.name === "Commute" && c.id === toId);
  const from = day.find((c) => c.name === "Commute" && c.id === fromId);
  return { start, end, toId, fromId, to, from };
}

export function commuteLength(day: Commitment[], work: Commitment) {
  const { to, from } = commuteEdges(day, work);
  const ride = to ?? from;
  return ride ? spanMinutes(ride.start, ride.end) : undefined;
}

export function saveEntry(
  day: Commitment[],
  entry: Commitment,
  minutes?: number | null,
) {
  const previous = day.find((c) => c.id === entry.id);
  const next = previous
    ? day.map((c) => (c.id === entry.id ? entry : c))
    : [...day, entry];
  if ((entry.name !== "Work" && entry.name !== "School") || minutes === undefined) return next;
  const { start, end, toId, fromId, to, from } = commuteEdges(next, entry);
  const retained = next.filter((c) => c !== to && c !== from);
  if (!minutes) return retained;
  // Do not reset individually edited commutes when saving unrelated work settings.
  if (previous && minutes === commuteLength(day, previous)) {
    const old = commuteEdges(day, previous);
    return next.map((c) => {
      if (c === to && c.end === old.start && start !== old.start)
        return {
          ...c,
          start: mod(start - spanMinutes(c.start, c.end)),
          end: start,
        };
      if (c === from && c.start === old.end && end !== old.end)
        return {
          ...c,
          start: end,
          end: mod(end + spanMinutes(c.start, c.end)),
        };
      return c;
    });
  }
  const ride = { name: "Commute", category: "work", flexible: false } as const;
  retained.push(
    { ...ride, id: toId, start: mod(start - minutes), end: start },
    { ...ride, id: fromId, start: end, end: mod(end + minutes) },
  );
  return retained;
}
