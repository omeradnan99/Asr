import { PRAYER_DURATION } from "./activities";
import type { PrayerTimes } from "./prayers";
import { mod, spanMinutes } from "./time";
import type { Commitment } from "./types";

export interface QuizAnswers {
  /** Minutes before Fajr that Suhoor starts (e.g. 45). Set 0 to skip Suhoor. */
  suhoorDuration: number;
  /** Wake up time in minutes after midnight (defaults to Suhoor start). */
  wakeUp: number;
  /** Bedtime in minutes after midnight. */
  bedtime: number;
  /** Whether the user has Work scheduled */
  hasWork: boolean;
  workStart: number;
  workEnd: number;
  workFlexible: boolean;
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

export function defaultQuizAnswers(prayers: PrayerTimes): QuizAnswers {
  const suhoorDuration = 45;
  const wakeUp = mod(prayers.Fajr - suhoorDuration);
  const napStart = mod(prayers.Dhuhr + PRAYER_DURATION + 45);
  const workoutStart = mod(prayers.Asr + PRAYER_DURATION + 15);
  return {
    suhoorDuration,
    wakeUp,
    bedtime: 22 * 60 + 30,
    hasWork: true,
    workStart: 8 * 60 + 30,
    workEnd: 16 * 60 + 30,
    workFlexible: false,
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

/**
 * Splits a daytime block [start, end) cleanly around any 15-minute prayer windows it overlaps,
 * so the resulting schedule has zero prayer conflicts.
 */
function splitAroundPrayers(
  start: number,
  end: number,
  prayers: { start: number; end: number }[],
): { start: number; end: number }[] {
  if (end <= start) return [{ start, end }];
  let pieces = [{ start, end }];
  for (const p of prayers) {
    if (p.end <= p.start) continue;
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

/** Build a clean, conflict-free schedule of the 12 standardized activities from chronological quiz answers. */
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

  // 3. Five fixed 15-minute prayers
  const prayerEntries: [keyof PrayerTimes, number][] = [
    ["Fajr", prayers.Fajr],
    ["Dhuhr", prayers.Dhuhr],
    ["Asr", prayers.Asr],
    ["Maghrib", prayers.Maghrib],
    ["Isha", prayers.Isha],
  ];
  const prayerIntervals: { start: number; end: number }[] = [];
  for (const [name, start] of prayerEntries) {
    const end = mod(start + PRAYER_DURATION);
    prayerIntervals.push({ start, end });
    list.push({
      id: `q-${name.toLowerCase()}`,
      name,
      category: "masjid",
      start,
      end,
      flexible: false,
    });
  }

  // 4. Work (automatically splits cleanly around Dhuhr/Asr if overlapping)
  if (answers.hasWork && spanMinutes(answers.workStart, answers.workEnd) > 0) {
    const workPieces = splitAroundPrayers(answers.workStart, answers.workEnd, prayerIntervals);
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
    const start = mod(prayers.Maghrib + PRAYER_DURATION);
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
    const start = mod(prayers.Isha + PRAYER_DURATION);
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
