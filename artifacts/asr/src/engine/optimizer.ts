import { DAY, STEP, type Commitment } from "./types";
import { buildTimeline, flexSpan, isValidCommitment, conflictMinutes, sleepMinutes } from "./schedule";
import { mod, spanMinutes } from "./time";

export type RefineStatus = "improved" | "no_improvement" | "sleep_below_target" | "invalid";

export interface RefineChange {
  id: string;
  name: string;
  fromStart: number;
  fromEnd: number;
  toStart: number;
  toEnd: number;
  shiftMinutes: number;
}

export interface RefineResult {
  status: RefineStatus;
  message: string;
  original: Commitment[];
  proposed: Commitment[];
  changes: RefineChange[];
}

interface Score {
  conflicts: number;
  longest: number;
  sumSquares: number;
  meaningful: number;
  moved: number;
  shift: number;
}

function score(list: Commitment[], base: Commitment[], minWindow: number): Score {
  const t = buildTimeline(list, minWindow);
  const meaningful = t.windows.filter((w) => w.meaningful);
  let moved = 0;
  let shift = 0;
  list.forEach((c, i) => {
    const d = Math.abs(c.start - base[i].start);
    const s = Math.min(d, DAY - d);
    if (s > 0) moved++;
    shift += s;
  });
  return {
    conflicts: conflictMinutes(list),
    longest: t.longestMinutes,
    sumSquares: meaningful.reduce((n, w) => n + w.duration * w.duration, 0),
    meaningful: t.meaningfulMinutes,
    moved,
    shift,
  };
}

/** true when a is strictly better than b. Priorities: fewer conflicts, longer window, consolidation, total, fewer moves. */
function better(a: Score, b: Score): boolean {
  if (a.conflicts !== b.conflicts) return a.conflicts < b.conflicts;
  if (a.longest !== b.longest) return a.longest > b.longest;
  if (a.sumSquares !== b.sumSquares) return a.sumSquares > b.sumSquares;
  if (a.meaningful !== b.meaningful) return a.meaningful > b.meaningful;
  if (a.moved !== b.moved) return a.moved < b.moved;
  return a.shift < b.shift;
}

function substantiallyBetter(a: Score, b: Score): boolean {
  return (
    a.conflicts < b.conflicts ||
    (a.conflicts === b.conflicts &&
      (a.longest > b.longest || a.sumSquares > b.sumSquares || a.meaningful > b.meaningful))
  );
}

/** Candidate starts for a flexible commitment, 15-minute steps within its permitted range. */
export function candidateStarts(c: Commitment): number[] {
  const duration = spanMinutes(c.start, c.end);
  const span = flexSpan(c);
  const earliest = c.earliest as number;
  const out = new Set<number>();
  out.add(c.start);
  for (let offset = 0; offset + duration <= span; offset += STEP) out.add(mod(earliest + offset));
  // allow the exact latest placement even when it is not on a 15-minute step
  if (span >= duration) out.add(mod(earliest + span - duration));
  return Array.from(out);
}

function moveTo(c: Commitment, start: number): Commitment {
  const duration = spanMinutes(c.start, c.end);
  return { ...c, start, end: mod(start + duration) };
}

const MAX_PASSES = 6;

/**
 * Deterministic bounded search. Fixed commitments never move; flexible ones move only
 * inside their permitted range; durations and the sleep total never shrink.
 */
export function refineSchedule(
  commitments: Commitment[],
  opts: { sleepTargetMinutes: number; minWindowMinutes: number; now?: number },
): RefineResult {
  const base = commitments.map((c) => ({ ...c }));
  const fail = (status: RefineStatus, message: string): RefineResult => ({
    status,
    message,
    original: base,
    proposed: base,
    changes: [],
  });

  if (base.length === 0 || base.some((c) => !isValidCommitment(c))) {
    return fail("invalid", "Some commitments have missing or invalid times. Fix them in Plan first.");
  }

  const originalSleep = sleepMinutes(base);
  if (originalSleep < opts.sleepTargetMinutes) {
    return fail(
      "sleep_below_target",
      "Planned sleep is below your target, so Asr will not optimize this day. Protect sleep in Plan first.",
    );
  }

  let current = base.map((c) => ({ ...c }));
  let currentScore = score(current, base, opts.minWindowMinutes);

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let improved = false;
    for (let i = 0; i < current.length; i++) {
      if (!current[i].flexible) continue;
      // Today can only move activities that have not started, including overnight spans.
      const duration = spanMinutes(base[i].start, base[i].end);
      if (opts.now !== undefined && (base[i].start <= opts.now || base[i].start + duration > DAY)) continue;
      let bestList = current;
      let bestScore = currentScore;
      for (const start of candidateStarts(base[i])) {
        if (start === current[i].start) continue;
        if (opts.now !== undefined && (start < opts.now || start + duration > DAY)) continue;
        const next = current.map((c, j) => (j === i ? moveTo(c, start) : c));
        if (sleepMinutes(next) < originalSleep) continue;
        const s = score(next, base, opts.minWindowMinutes);
        if (better(s, bestScore)) {
          bestScore = s;
          bestList = next;
        }
      }
      if (bestList !== current) {
        current = bestList;
        currentScore = bestScore;
        improved = true;
      }
    }
    if (!improved) break;
  }

  const baseScore = score(base, base, opts.minWindowMinutes);
  const changes: RefineChange[] = [];
  current.forEach((c, i) => {
    if (c.start !== base[i].start) {
      const d = mod(c.start - base[i].start);
      changes.push({
        id: c.id,
        name: c.name,
        fromStart: base[i].start,
        fromEnd: base[i].end,
        toStart: c.start,
        toEnd: c.end,
        shiftMinutes: d > DAY / 2 ? d - DAY : d,
      });
    }
  });

  if (changes.length === 0 || !substantiallyBetter(currentScore, baseScore)) {
    return {
      status: "no_improvement",
      message:
        "No safe rearrangement creates better windows within your flexible ranges. Your day is already well arranged.",
      original: base,
      proposed: base,
      changes: [],
    };
  }

  return {
    status: "improved",
    message: "Flexible commitments move within their permitted ranges. Sleep and durations are unchanged.",
    original: base,
    proposed: current,
    changes,
  };
}
