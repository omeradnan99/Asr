import { isPrayerActivity } from "./activities";
import {
  DAY,
  type Category,
  type Commitment,
  type Conflict,
  type Interval,
  type Segment,
  type SegmentKind,
  type Timeline,
  type Window,
} from "./types";
import {
  commitmentIntervals,
  complement,
  isValidMinute,
  overlapMinutes,
  spanMinutes,
  totalMinutes,
  unionIntervals,
} from "./time";

export const CATEGORY_LABEL: Record<Category, string> = {
  sleep: "Sleep",
  work: "Work or study",
  masjid: "Masjid",
  other: "Other responsibilities",
};

export const KIND_LABEL: Record<SegmentKind, string> = {
  ...CATEGORY_LABEL,
  free: "Potential personal time",
  conflict: "Overlapping commitments",
};

export function isValidCommitment(c: Commitment): boolean {
  if (!c.name.trim()) return false;
  if (!isValidMinute(c.start) || !isValidMinute(c.end)) return false;
  const dur = spanMinutes(c.start, c.end);
  if (dur === 0 && !isPrayerActivity(c.name)) return false;
  if (c.flexible) {
    if (dur === 0) return false;
    if (!isValidMinute(c.earliest) || !isValidMinute(c.latest)) return false;
    if (flexSpan(c) < dur) return false;
  }
  return true;
}

/** Length of the permitted scheduling range of a flexible commitment. */
export function flexSpan(c: Commitment): number {
  if (!isValidMinute(c.earliest) || !isValidMinute(c.latest)) return 0;
  return spanMinutes(c.earliest, c.latest);
}

/** Does the commitment sit entirely within its permitted range (always true for fixed ones)? */
export function withinPermittedRange(c: Commitment): boolean {
  if (!c.flexible) return true;
  const span = flexSpan(c);
  const offset = (((c.start - (c.earliest as number)) % DAY) + DAY) % DAY;
  return offset + spanMinutes(c.start, c.end) <= span;
}

export function sleepIntervals(commitments: Commitment[]): Interval[] {
  return unionIntervals(
    commitments
      .filter((c) => c.category === "sleep")
      .flatMap(commitmentIntervals),
  );
}

export function sleepMinutes(commitments: Commitment[]): number {
  return totalMinutes(sleepIntervals(commitments));
}

/** Free windows with wrap-around merged (e.g. 11 PM to 1 AM is one window). */
export function freeWindows(
  commitments: Commitment[],
  minWindow: number,
): Window[] {
  const valid = commitments.filter((c) => spanMinutes(c.start, c.end) > 0);
  const free = complement(valid.flatMap(commitmentIntervals));
  if (free.length === 0) return [];
  const raw = free.map((f) => ({ start: f.start, end: f.end }));
  if (raw.length > 1 && raw[0].start === 0 && raw[raw.length - 1].end === DAY) {
    const last = raw.pop() as Interval;
    raw[0] = { start: last.start, end: raw[0].end + DAY };
  } else if (raw.length === 1 && raw[0].start === 0 && raw[0].end === DAY) {
    return [
      { start: 0, end: DAY, duration: DAY, meaningful: DAY >= minWindow },
    ];
  }
  return raw
    .map((i) => {
      const duration = i.end - i.start;
      return {
        start: i.start % DAY,
        end: i.end,
        duration,
        meaningful: duration >= minWindow,
      };
    })
    .sort((a, b) => a.start - b.start);
}

export function findConflicts(commitments: Commitment[]): Conflict[] {
  const valid = commitments.filter((c) => spanMinutes(c.start, c.end) > 0);
  const out: Conflict[] = [];
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      const minutes = overlapMinutes(
        commitmentIntervals(valid[i]),
        commitmentIntervals(valid[j]),
      );
      if (minutes > 0)
        out.push({ a: valid[i].name, b: valid[j].name, minutes });
    }
  }
  return out;
}

/** Minutes covered by two or more commitments (counted once). */
export function conflictMinutes(commitments: Commitment[]): number {
  const valid = commitments.filter((c) => spanMinutes(c.start, c.end) > 0);
  const counts = new Array<number>(DAY).fill(0);
  for (const c of valid) {
    for (const i of commitmentIntervals(c))
      for (let m = i.start; m < i.end; m++) counts[m]++;
  }
  return counts.reduce((n, v) => n + (v > 1 ? 1 : 0), 0);
}

const SEGMENT_PRIORITY: Category[] = ["sleep", "masjid", "work", "other"];

/**
 * Build the full-day picture: contiguous segments that cover exactly 1,440 minutes,
 * free windows, conflicts and summary numbers. Overlaps are never double-counted.
 */
export function buildTimeline(
  commitments: Commitment[],
  minWindow: number,
): Timeline {
  const valid = commitments.filter((c) => spanMinutes(c.start, c.end) > 0);
  const owners: number[][] = Array.from({ length: DAY }, () => []);
  valid.forEach((c, idx) => {
    for (const i of commitmentIntervals(c))
      for (let m = i.start; m < i.end; m++) owners[m].push(idx);
  });

  const keyOf = (m: number) => owners[m].join(",");
  const raw: Segment[] = [];
  let startMinute = 0;
  for (let m = 1; m <= DAY; m++) {
    if (m === DAY || keyOf(m) !== keyOf(startMinute)) {
      const idxs = owners[startMinute];
      const cats = Array.from(new Set(idxs.map((i) => valid[i].category)));
      let kind: SegmentKind;
      if (idxs.length === 0) kind = "free";
      else if (idxs.length === 1) kind = valid[idxs[0]].category;
      else if (cats.length === 1) kind = cats[0];
      else kind = "conflict";
      // Two commitments of the same category overlapping is still an overlap worth flagging.
      if (idxs.length > 1) kind = "conflict";
      cats.sort(
        (a, b) => SEGMENT_PRIORITY.indexOf(a) - SEGMENT_PRIORITY.indexOf(b),
      );
      raw.push({
        kind,
        start: startMinute,
        end: m,
        duration: m - startMinute,
        ids: idxs.map((i) => valid[i].id),
        names: idxs.map((i) => valid[i].name),
        categories: cats,
      });
      startMinute = m;
    }
  }

  // Merge neighbours with identical ownership, including across midnight.
  const same = (a: Segment, b: Segment) =>
    a.kind === b.kind &&
    a.ids.length === b.ids.length &&
    a.ids.every((id, i) => id === b.ids[i]);
  const merged: Segment[] = [];
  for (const s of raw) {
    const last = merged[merged.length - 1];
    if (last && same(last, s)) {
      last.end = s.end;
      last.duration += s.duration;
    } else merged.push({ ...s });
  }
  if (merged.length > 1 && same(merged[0], merged[merged.length - 1])) {
    const last = merged.pop() as Segment;
    merged[0] = {
      ...merged[0],
      start: last.start,
      end: merged[0].end + DAY,
      duration: merged[0].duration + last.duration,
    };
  }

  const occupiedMinutes = owners.reduce((n, o) => n + (o.length ? 1 : 0), 0);
  const freeMinutes = DAY - occupiedMinutes;
  const windows = freeWindows(valid, minWindow);
  const meaningful = windows.filter((w) => w.meaningful);
  return {
    segments: merged,
    windows,
    conflicts: findConflicts(valid),
    occupiedMinutes,
    freeMinutes,
    meaningfulMinutes: meaningful.reduce((n, w) => n + w.duration, 0),
    longestMinutes: meaningful.reduce((n, w) => Math.max(n, w.duration), 0),
    sleepMinutes: sleepMinutes(valid),
  };
}

export function windowLabel(startMinute: number): string {
  const h = Math.floor(startMinute / 60);
  if (h < 5) return "Night";
  if (h < 8) return "Early morning";
  if (h < 11) return "Morning";
  if (h < 13) return "Midday";
  if (h < 15) return "Afternoon";
  if (h < 18) return "Late afternoon";
  if (h < 20) return "Early evening";
  if (h < 22) return "Evening";
  return "Late night";
}

/** Whole-Ramadan projection from the recurring daily schedule. */
export function ramadanMinutes(dailyMinutes: number, days: 29 | 30): number {
  return dailyMinutes * days;
}
