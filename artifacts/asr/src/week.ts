import {
  defaultState,
  loadState,
  parseState,
  type AppState,
  type StorageLike,
} from "./store";
import {
  applyPrayerTimesToSchedule,
  calculatePrayerTimes,
  duhaWindow,
} from "./engine/prayers";
import { isPrayerActivity } from "./engine/activities";
import { mod, spanMinutes } from "./engine/time";
import { buildScheduleFromQuiz, restoreMorning } from "./engine/quiz";
import type { Settings, Commitment } from "./engine/types";

export const WEEK_KEY = "asr.days.v1";
export type Days = Record<string, AppState>;
export const dateKey = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const dateFor = (key: string) => new Date(`${key}T12:00:00`);
export const weekDates = (today: string) =>
  Array.from({ length: 7 }, (_, i) => {
    const d = dateFor(today);
    d.setDate(d.getDate() + i);
    return dateKey(d);
  });
export const dateLabel = (key: string) =>
  dateFor(key).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
export function loadDays(storage: StorageLike | null, today: string): Days {
  const days: Days = {};
  try {
    const raw = storage?.getItem(WEEK_KEY);
    if (raw)
      for (const [key, value] of Object.entries(JSON.parse(raw))) {
        if (/^\d{4}-\d\d-\d\d$/.test(key))
          days[key] = parseState(JSON.stringify(value));
      }
  } catch {
    return { [today]: loadState(storage) };
  }
  if (!Object.keys(days).length) days[today] = loadState(storage);
  return days;
}
export function solarInput(settings: Settings, date: Date) {
  return settings.location
    ? {
        ...settings.location,
        date,
        method: settings.prayerMethod,
        school: settings.juristicSchool,
      }
    : null;
}
export function capDuha(entries: Commitment[], settings: Settings, date: Date) {
  const input = solarInput(settings, date);
  const bounds = input && duhaWindow(input);
  return entries.map((c) => {
    if (c.name !== "Ishraq/Duha") return c;
    if (!bounds)
      throw new Error("No safe Ishraq/Duha window for this date and location.");
    const duration = Math.min(
      spanMinutes(c.start, c.end),
      bounds.end - bounds.start,
    );
    const start = Math.max(
      bounds.start,
      Math.min(c.start, bounds.end - duration),
    );
    return { ...c, start, end: start + duration, flexible: false };
  });
}
export function copyDay(
  source: AppState,
  key: string,
  includeInvites = false,
): AppState {
  const date = dateFor(key),
    input = solarInput(source.settings, date);
  const entries = source.commitments
    .filter((c) => includeInvites || c.name !== "Get Together")
    .map((c) => ({ ...c }));
  const next = { ...source, isExample: false, commitments: entries };
  if (!input) return next;
  const times = calculatePrayerTimes(input);
  const prev = (name: string) => entries.find((c) => c.name === name);
  const fajr = prev("Fajr"),
    suhoor = prev("Suhoor");
  const shifted = entries.map((c) => {
    let delta = 0;
    if (
      fajr &&
      ((c.name === "Suhoor" && c.end === fajr.start) ||
        (c.name === "Sleep" && c.end === (suhoor?.start ?? fajr.start)))
    )
      delta = times.Fajr - fajr.start;
    if (c.name === "Iftar" || c.name === "Taraweeh") {
      const name = c.name === "Iftar" ? "Maghrib" : "Isha";
      const prayer = prev(name);
      if (prayer && prayer.end === c.start) delta = times[name] - prayer.start;
    }
    if (!delta) return c;
    return {
      ...c,
      start: c.name === "Sleep" ? c.start : mod(c.start + delta),
      end: mod(c.end + delta),
    };
  });
  let copied = applyPrayerTimesToSchedule(shifted, times);
  if (source.quizAnswers) {
    next.quizAnswers = restoreMorning(source.quizAnswers, times);
    // Rebuild only untouched guided work blocks so prayer breaks track the new date.
    const originalTimes = {
      Fajr: fajr?.start ?? times.Fajr,
      Dhuhr: prev("Dhuhr")?.start ?? times.Dhuhr,
      Asr: prev("Asr")?.start ?? times.Asr,
      Maghrib: prev("Maghrib")?.start ?? times.Maghrib,
      Isha: prev("Isha")?.start ?? times.Isha,
    };
    const isWork = (c: Commitment) => /^q-work(-\d+)?$/.test(c.id);
    const before = buildScheduleFromQuiz(
      source.quizAnswers,
      originalTimes,
    ).filter(isWork);
    const actual = entries.filter(isWork);
    if (
      before.length === actual.length &&
      before.every(
        (c, i) =>
          c.name === actual[i].name &&
          c.start === actual[i].start &&
          c.end === actual[i].end &&
          c.flexible === actual[i].flexible,
      )
    ) {
      copied = copied
        .filter((c) => !isWork(c))
        .concat(buildScheduleFromQuiz(next.quizAnswers, times).filter(isWork));
    }
  }
  next.commitments = capDuha(copied, source.settings, date);
  return next;
}
export function emptyDay(base: AppState, key: string) {
  const template = defaultState();
  template.settings = base.settings;
  template.commitments = template.commitments
    .filter((c) => isPrayerActivity(c.name))
    .map((c) => ({
      ...c,
      end: mod(c.start + (base.quizAnswers?.prayerDuration ?? 0)),
    }));
  return copyDay(template, key);
}
