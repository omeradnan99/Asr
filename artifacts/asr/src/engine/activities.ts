import type { Category } from "./types";

export const PRAYER_DURATION = 0;

export type ScheduleActivityName =
  | "Ishraq/Duha"
  | "Get Together"
  | "Custom"
  | "Sleep"
  | "Suhoor"
  | "Fajr"
  | "Work"
  | "School"
  | "Commute"
  | "Midday Nap"
  | "Dhuhr"
  | "Asr"
  | "Workout"
  | "Iftar"
  | "Maghrib"
  | "Isha"
  | "Taraweeh";

export type WindowTaskName = "Dhikr" | "Salah" | "Quran";

export type ActivityName = ScheduleActivityName | WindowTaskName;

export interface ActivityDef {
  name: ActivityName;
  category: Category;
  isPrayer: boolean;
  defaultStart: number;
  defaultDuration: number;
}

const hm = (h: number, m = 0) => h * 60 + m;

export const EXTRAS:ActivityDef[]=[
 {name:"Ishraq/Duha",category:"masjid",isPrayer:false,defaultStart:hm(8,0),defaultDuration:15},
 {name:"Get Together",category:"other",isPrayer:false,defaultStart:hm(18,0),defaultDuration:120},
 {name:"Custom",category:"other",isPrayer:false,defaultStart:hm(12,0),defaultDuration:60},
];

export const ACTIVITIES: ActivityDef[] = [
  { name: "Sleep", category: "sleep", isPrayer: false, defaultStart: hm(22, 30), defaultDuration: 360 },
  { name: "Suhoor", category: "other", isPrayer: false, defaultStart: hm(4, 30), defaultDuration: 45 },
  { name: "Fajr", category: "masjid", isPrayer: true, defaultStart: hm(5, 15), defaultDuration: PRAYER_DURATION },
  { name: "Work", category: "work", isPrayer: false, defaultStart: hm(8, 30), defaultDuration: 255 },
  { name: "School", category: "work", isPrayer: false, defaultStart: hm(8, 30), defaultDuration: 390 },
  { name: "Commute", category: "work", isPrayer: false, defaultStart: hm(8, 0), defaultDuration: 30 },
  { name: "Midday Nap", category: "sleep", isPrayer: false, defaultStart: hm(14, 0), defaultDuration: 120 },
  { name: "Dhuhr", category: "masjid", isPrayer: true, defaultStart: hm(12, 45), defaultDuration: PRAYER_DURATION },
  { name: "Asr", category: "masjid", isPrayer: true, defaultStart: hm(16, 30), defaultDuration: PRAYER_DURATION },
  { name: "Workout", category: "other", isPrayer: false, defaultStart: hm(17, 0), defaultDuration: 45 },
  { name: "Iftar", category: "other", isPrayer: false, defaultStart: hm(18, 30), defaultDuration: 45 },
  { name: "Maghrib", category: "masjid", isPrayer: true, defaultStart: hm(18, 15), defaultDuration: PRAYER_DURATION },
  { name: "Isha", category: "masjid", isPrayer: true, defaultStart: hm(20, 15), defaultDuration: PRAYER_DURATION },
  { name: "Taraweeh", category: "masjid", isPrayer: false, defaultStart: hm(20, 30), defaultDuration: 75 },
  ...EXTRAS,
];

export const WINDOW_TASKS: ActivityDef[] = [
  { name: "Dhikr", category: "masjid", isPrayer: false, defaultStart: hm(22, 0), defaultDuration: 30 },
  { name: "Salah", category: "masjid", isPrayer: false, defaultStart: hm(22, 0), defaultDuration: 30 },
  { name: "Quran", category: "masjid", isPrayer: false, defaultStart: hm(22, 0), defaultDuration: 30 },
];

export const ACTIVITY_MAP: Record<string, ActivityDef> = Object.fromEntries(
  [...ACTIVITIES, ...WINDOW_TASKS].map((a) => [a.name, a]),
);

export function isPrayerActivity(name: string): boolean {
  return ACTIVITY_MAP[name]?.isPrayer ?? false;
}

export function isWindowTask(name: string): name is WindowTaskName {
  return name === "Dhikr" || name === "Salah" || name === "Quran";
}

export function getActivityDef(name: string): ActivityDef {
  return Object.hasOwn(ACTIVITY_MAP,name) ? ACTIVITY_MAP[name] : ACTIVITY_MAP.Custom;
}

export type SalahBlockReason = "before_dhuhr" | "between_dhuhr_and_asr" | "both";

const DAY = 1440;
const mod = (n: number) => ((n % DAY) + DAY) % DAY;

function splitRange(start: number, end: number): [number, number][] {
  const s = mod(start);
  const e = mod(end);
  if (s === e) return [];
  if (s < e) return [[s, e]];
  return [
    [s, DAY],
    [0, e],
  ];
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  const aSegs = splitRange(aStart, aEnd);
  const bSegs = splitRange(bStart, bEnd);
  for (const [as, ae] of aSegs) {
    for (const [bs, be] of bSegs) {
      if (as < be && bs < ae) return true;
    }
  }
  return false;
}

/**
 * Checks whether voluntary Salah is blocked for [start, end).
 * Blocked during the 30 minutes before Dhuhr and between Dhuhr and Asr.
 */
export function getSalahBlockReason(
  start: number,
  end: number,
  prayers: { dhuhr: number; asr: number },
): SalahBlockReason | null {
  if (mod(start) === mod(end)) return null;
  const beforeDhuhr = rangesOverlap(start, end, mod(prayers.dhuhr - 30), prayers.dhuhr);
  const betweenDhuhrAndAsr = rangesOverlap(start, end, prayers.dhuhr, prayers.asr);
  if (beforeDhuhr && betweenDhuhrAndAsr) return "both";
  if (beforeDhuhr) return "before_dhuhr";
  if (betweenDhuhrAndAsr) return "between_dhuhr_and_asr";
  return null;
}
