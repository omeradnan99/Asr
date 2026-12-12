import { PRAYER_DURATION } from "./activities";
import type { PrayerTimes } from "./prayers";
import { mod, spanMinutes } from "./time";
import type { Commitment } from "./types";

function splitCircular(start: number, end: number): [number, number][] {
  const s = mod(start);
  const e = mod(end);
  if (s === e) return [];
  if (s < e) return [[s, e]];
  return [
    [s, 1440],
    [0, e],
  ];
}

export interface QuizAnswers {
  /** Minutes spent on each of the five daily prayers (e.g. 10, 15, 20, 30). */
  prayerDuration: number;
  /** Minutes before Fajr that Suhoor starts (e.g. 45). Set 0 to skip Suhoor. */
  suhoorDuration: number;
  /** Wake up time in minutes after midnight (defaults to Suhoor start). */
  wakeUp: number;
  /** Missing only on legacy schedules, before users could explicitly link to Fajr. */
  autoWake?: boolean;
  /** Bedtime in minutes after midnight. */
  bedtime: number;
  /** Whether the user has Work scheduled */
  hasWork: boolean;
  workStart: number;
  workEnd: number;
  workFlexible: boolean;
  /** Optional commute before and after Work */
  hasCommute: boolean;
  commuteMinutes: number;
  /** Optional Midday Nap */
  hasNap: boolean;
  napStart: number;
  napDuration: number;
  /** Optional Workout */
  hasWorkout: boolean;
  workoutStart: number;
  workoutDuration: number;
  /** Iftar duration right after Maghrib (minutes, e.g. 45) */
  iftarDuration: number;
  /** Optional Taraweeh right after Isha (minutes, e.g. 75; 0 to skip) */
  taraweehDuration: number;
}

export interface WorkOverlapFlag {
  kind: "suhoor_fajr" | "iftar_maghrib";
  label: string;
  windowStart: number;
  windowEnd: number;
}

export function morningStart(prayers: PrayerTimes, minutes: number) {
  return mod(prayers.Fajr - minutes);
}

export function restoreMorning(a: QuizAnswers, prayers: PrayerTimes): QuizAnswers {
  const start = morningStart(prayers, a.suhoorDuration);
  const autoWake = a.autoWake ?? (a.wakeUp === start);
  return { ...a, autoWake, wakeUp: autoWake ? start : a.wakeUp };
}

export function defaultQuizAnswers(prayers: PrayerTimes): QuizAnswers {
  const prayerDuration = 15;
  const suhoorDuration = 45;
  const wakeUp = mod(prayers.Fajr - suhoorDuration);
  const napStart = mod(prayers.Dhuhr + prayerDuration + 45);
  const workoutStart = mod(prayers.Asr + prayerDuration + 15);
  return {
    prayerDuration,
    suhoorDuration,
    wakeUp,
    autoWake: true,
    bedtime: 22 * 60 + 30,
    hasWork: true,
    workStart: 8 * 60 + 30,
    workEnd: 16 * 60 + 30,
    workFlexible: false,
    hasCommute: false,
    commuteMinutes: 0,
    hasNap: false,
    napStart,
    napDuration: 60,
    hasWorkout: true,
    workoutStart,
    workoutDuration: 45,
    iftarDuration: 45,
    taraweehDuration: 75,
  };
}

/** True if two circular day intervals [aStart, aEnd) and [bStart, bEnd) overlap by at least 1 minute. */
function circularIntervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  const aSegs = splitCircular(aStart, aEnd);
  const bSegs = splitCircular(bStart, bEnd);
  for (const [as, ae] of aSegs) {
    for (const [bs, be] of bSegs) {
      if (as < be && bs < ae) return true;
    }
  }
  return false;
}

/** Flag if Work (including Commute, when enabled) overlaps with Suhoor/Fajr or Iftar/Maghrib. */
export function detectWorkOverlaps(
  answers: QuizAnswers,
  prayers: PrayerTimes,
): WorkOverlapFlag[] {
  const workSpan = spanMinutes(answers.workStart, answers.workEnd);
  if (!answers.hasWork || workSpan <= 0) {
    return [];
  }
  const commute = answers.hasCommute && answers.commuteMinutes > 0 ? answers.commuteMinutes : 0;
  const useCommute = commute > 0 && workSpan + commute * 2 < 1440;
  const effectiveStart = useCommute ? mod(answers.workStart - commute) : answers.workStart;
  const effectiveEnd = useCommute ? mod(answers.workEnd + commute) : answers.workEnd;
  const flags: WorkOverlapFlag[] = [];

  const prayerDur = answers.prayerDuration ?? PRAYER_DURATION;
  const suhoorFajrStart =
    answers.suhoorDuration > 0 ? mod(prayers.Fajr - answers.suhoorDuration) : prayers.Fajr;
  const suhoorFajrEnd = mod(prayers.Fajr + Math.max(1, prayerDur));
  if (circularIntervalsOverlap(effectiveStart, effectiveEnd, suhoorFajrStart, suhoorFajrEnd)) {
    flags.push({
      kind: "suhoor_fajr",
      label: answers.suhoorDuration > 0 ? "Suhoor / Fajr" : "Fajr",
      windowStart: suhoorFajrStart,
      windowEnd: answers.suhoorDuration > 0 ? mod(prayers.Fajr + prayerDur) : suhoorFajrEnd,
    });
  }

  const maghribIftarStart = prayers.Maghrib;
  const maghribIftarEnd = mod(
    prayers.Maghrib + (answers.iftarDuration > 0 ? prayerDur + answers.iftarDuration : Math.max(1, prayerDur)),
  );
  if (
    circularIntervalsOverlap(effectiveStart, effectiveEnd, maghribIftarStart, maghribIftarEnd)
  ) {
    flags.push({
      kind: "iftar_maghrib",
      label: answers.iftarDuration > 0 ? "Iftar / Maghrib" : "Maghrib",
      windowStart: maghribIftarStart,
      windowEnd: maghribIftarEnd,
    });
  }

  return flags;
}

/**
 * Splits a block [start, end) cleanly around any pause intervals (Dhuhr, Asr, Midday Nap),
 * preserving wrap-around spans when end < start.
 */
function splitAroundPauses(
  start: number,
  end: number,
  pauses: { start: number; end: number }[],
): { start: number; end: number }[] {
  const baseSegs = splitCircular(start, end).map(([s, e]) => ({ start: s, end: e }));
  const pauseSegs: { start: number; end: number }[] = [];
  for (const p of pauses) {
    for (const [ps, pe] of splitCircular(p.start, p.end)) {
      pauseSegs.push({ start: ps, end: pe });
    }
  }
  let pieces = baseSegs;
  for (const p of pauseSegs) {
    const next: { start: number; end: number }[] = [];
    for (const seg of pieces) {
      if (p.end <= seg.start || p.start >= seg.end) {
        next.push(seg);
      } else {
        if (p.start > seg.start) next.push({ start: seg.start, end: p.start });
        if (p.end < seg.end) next.push({ start: p.end, end: seg.end });
      }
    }
    pieces = next;
  }
  return pieces.filter((seg) => seg.end - seg.start >= 15);
}

/** Build a schedule of the 12 standardized activities from chronological quiz answers. */
export function buildScheduleFromQuiz(answers: QuizAnswers, prayers: PrayerTimes): Commitment[] {
  const list: Commitment[] = [];

  // 1. Sleep (bedtime -> wakeUp)
  if (spanMinutes(answers.bedtime, answers.wakeUp) > 0) {
    list.push({
      id: "q-sleep",
      name: "Sleep",
      category: "sleep",
      start: mod(answers.bedtime),
      end: mod(answers.wakeUp),
      flexible: false,
    });
  }

  // 2. Suhoor (anchored right before Fajr)
  if (answers.suhoorDuration > 0) {
    const suhoorStart = mod(prayers.Fajr - answers.suhoorDuration);
    list.push({
      id: "q-suhoor",
      name: "Suhoor",
      category: "other",
      start: suhoorStart,
      end: prayers.Fajr,
      flexible: false,
    });
  }

  // 3. Five daily prayers using the user's chosen duration
  const prayerDur = answers.prayerDuration ?? PRAYER_DURATION;
  const prayerEntries: [keyof PrayerTimes, number][] = [
    ["Fajr", prayers.Fajr],
    ["Dhuhr", prayers.Dhuhr],
    ["Asr", prayers.Asr],
    ["Maghrib", prayers.Maghrib],
    ["Isha", prayers.Isha],
  ];
  for (const [name, start] of prayerEntries) {
    const end = mod(start + prayerDur);
    list.push({
      id: `q-${name.toLowerCase()}`,
      name,
      category: "masjid",
      start,
      end,
      flexible: false,
    });
  }

  // 4. Work (pauses cleanly around Dhuhr, Asr, and Midday Nap; preserves Suhoor/Fajr & Iftar/Maghrib overlaps so they are flagged)
  const workPauses: { start: number; end: number }[] = [];
  if (prayerDur > 0) {
    workPauses.push(
      { start: prayers.Dhuhr, end: mod(prayers.Dhuhr + prayerDur) },
      { start: prayers.Asr, end: mod(prayers.Asr + prayerDur) },
    );
  }
  if (answers.hasNap && answers.napDuration > 0) {
    workPauses.push({
      start: mod(answers.napStart),
      end: mod(answers.napStart + answers.napDuration),
    });
  }

  if (answers.hasWork && spanMinutes(answers.workStart, answers.workEnd) > 0) {
    if (answers.hasCommute && answers.commuteMinutes > 0) {
      list.push({
        id: "q-commute-to",
        name: "Commute",
        category: "work",
        start: mod(answers.workStart - answers.commuteMinutes),
        end: mod(answers.workStart),
        flexible: false,
      });
    }

    const workPieces = splitAroundPauses(answers.workStart, answers.workEnd, workPauses);
    workPieces.forEach((piece, idx) => {
      const flex = answers.workFlexible && workPieces.length === 1;
      list.push({
        id: idx === 0 ? "q-work" : `q-work-${idx + 1}`,
        name: "Work",
        category: "work",
        start: mod(piece.start),
        end: mod(piece.end),
        flexible: flex,
        ...(flex
          ? { earliest: mod(piece.start - 60), latest: mod(piece.end + 60) }
          : {}),
      });
    });

    if (answers.hasCommute && answers.commuteMinutes > 0) {
      list.push({
        id: "q-commute-from",
        name: "Commute",
        category: "work",
        start: mod(answers.workEnd),
        end: mod(answers.workEnd + answers.commuteMinutes),
        flexible: false,
      });
    }
  }

  // 5. Midday Nap (optional, flexible by default)
  if (answers.hasNap && answers.napDuration > 0) {
    const start = mod(answers.napStart);
    const end = mod(start + answers.napDuration);
    list.push({
      id: "q-nap",
      name: "Midday Nap",
      category: "sleep",
      start,
      end,
      flexible: true,
      earliest: mod(start - 45),
      latest: mod(end + 45),
    });
  }

  // 6. Workout (optional, flexible by default)
  if (answers.hasWorkout && answers.workoutDuration > 0) {
    const start = mod(answers.workoutStart);
    const end = mod(start + answers.workoutDuration);
    list.push({
      id: "q-workout",
      name: "Workout",
      category: "other",
      start,
      end,
      flexible: true,
      earliest: mod(start - 45),
      latest: mod(end + 45),
    });
  }

  // 7. Iftar (anchored right after Maghrib)
  if (answers.iftarDuration > 0) {
    const start = mod(prayers.Maghrib + prayerDur);
    list.push({
      id: "q-iftar",
      name: "Iftar",
      category: "other",
      start,
      end: mod(start + answers.iftarDuration),
      flexible: false,
    });
  }

  // 8. Taraweeh (optional, anchored right after Isha)
  if (answers.taraweehDuration > 0) {
    const start = mod(prayers.Isha + prayerDur);
    list.push({
      id: "q-taraweeh",
      name: "Taraweeh",
      category: "masjid",
      start,
      end: mod(start + answers.taraweehDuration),
      flexible: false,
    });
  }

  return list;
}
