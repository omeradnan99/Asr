import type { Category } from "./types";

export const PRAYER_DURATION = 15;

export type ActivityName =
  | "Sleep"
  | "Suhoor"
  | "Fajr"
  | "Work"
  | "Midday Nap"
  | "Dhuhr"
  | "Asr"
  | "Workout"
  | "Iftar"
  | "Maghrib"
  | "Isha"
  | "Taraweeh";

export interface ActivityDef {
  name: ActivityName;
  category: Category;
  isPrayer: boolean;
  defaultStart: number;
  defaultDuration: number;
}

const hm = (h: number, m = 0) => h * 60 + m;

export const ACTIVITIES: ActivityDef[] = [
  { name: "Sleep", category: "sleep", isPrayer: false, defaultStart: hm(22, 30), defaultDuration: 360 },
  { name: "Suhoor", category: "other", isPrayer: false, defaultStart: hm(4, 30), defaultDuration: 45 },
  { name: "Fajr", category: "masjid", isPrayer: true, defaultStart: hm(5, 15), defaultDuration: PRAYER_DURATION },
  { name: "Work", category: "work", isPrayer: false, defaultStart: hm(8, 30), defaultDuration: 255 },
  { name: "Midday Nap", category: "sleep", isPrayer: false, defaultStart: hm(14, 0), defaultDuration: 120 },
  { name: "Dhuhr", category: "masjid", isPrayer: true, defaultStart: hm(12, 45), defaultDuration: PRAYER_DURATION },
  { name: "Asr", category: "masjid", isPrayer: true, defaultStart: hm(16, 30), defaultDuration: PRAYER_DURATION },
  { name: "Workout", category: "other", isPrayer: false, defaultStart: hm(17, 0), defaultDuration: 45 },
  { name: "Iftar", category: "other", isPrayer: false, defaultStart: hm(18, 30), defaultDuration: 45 },
  { name: "Maghrib", category: "masjid", isPrayer: true, defaultStart: hm(18, 15), defaultDuration: PRAYER_DURATION },
  { name: "Isha", category: "masjid", isPrayer: true, defaultStart: hm(20, 15), defaultDuration: PRAYER_DURATION },
  { name: "Taraweeh", category: "masjid", isPrayer: false, defaultStart: hm(20, 30), defaultDuration: 75 },
];

export const ACTIVITY_MAP: Record<string, ActivityDef> = Object.fromEntries(
  ACTIVITIES.map((a) => [a.name, a]),
);

export function isPrayerActivity(name: string): boolean {
  return ACTIVITY_MAP[name]?.isPrayer ?? false;
}

export function getActivityDef(name: string): ActivityDef {
  return ACTIVITY_MAP[name] ?? ACTIVITIES[0];
}
