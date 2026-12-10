import type { Commitment, Settings } from "./types";

const hm = (h: number, m = 0) => h * 60 + m;

/** Editable example routine (prayers default to 0-minute markers; users can set their own duration). */
export const EXAMPLE_COMMITMENTS: Commitment[] = [
  { id: "ex-sleep", name: "Sleep", category: "sleep", start: hm(22, 30), end: hm(4, 30), flexible: false },
  { id: "ex-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
  { id: "ex-fajr", name: "Fajr", category: "masjid", start: hm(5, 15), end: hm(5, 15), flexible: false },
  { id: "ex-work", name: "Work", category: "work", start: hm(8, 30), end: hm(12, 45), flexible: false },
  { id: "ex-dhuhr", name: "Dhuhr", category: "masjid", start: hm(12, 45), end: hm(12, 45), flexible: false },
  {
    id: "ex-nap",
    name: "Midday Nap",
    category: "sleep",
    start: hm(14, 0),
    end: hm(16, 0),
    flexible: true,
    earliest: hm(13, 0),
    latest: hm(16, 30),
  },
  { id: "ex-asr", name: "Asr", category: "masjid", start: hm(16, 30), end: hm(16, 30), flexible: false },
  {
    id: "ex-workout",
    name: "Workout",
    category: "other",
    start: hm(17, 0),
    end: hm(17, 45),
    flexible: true,
    earliest: hm(16, 45),
    latest: hm(18, 15),
  },
  { id: "ex-maghrib", name: "Maghrib", category: "masjid", start: hm(18, 15), end: hm(18, 15), flexible: false },
  { id: "ex-iftar", name: "Iftar", category: "other", start: hm(18, 30), end: hm(19, 15), flexible: false },
  { id: "ex-isha", name: "Isha", category: "masjid", start: hm(20, 15), end: hm(20, 15), flexible: false },
  { id: "ex-taraweeh", name: "Taraweeh", category: "masjid", start: hm(20, 30), end: hm(21, 45), flexible: false },
];

export const DEFAULT_SETTINGS: Settings = {
  sleepTargetMinutes: 480,
  minWindowMinutes: 15,
  ramadanDays: 30,
  prayerMethod: "ISNA",
  juristicSchool: "standard",
};
