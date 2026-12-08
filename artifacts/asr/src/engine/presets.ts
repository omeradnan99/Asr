import { EXAMPLE_COMMITMENTS } from "./defaults";
import type { Commitment } from "./types";

const hm = (h: number, m = 0) => h * 60 + m;

export interface SchedulePreset {
  id: string;
  label: string;
  summary: string;
  commitments: Commitment[];
}

export const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "ramadan-balanced",
    label: "Balanced",
    summary: "Split sleep, morning work, midday nap, workout & Taraweeh",
    commitments: EXAMPLE_COMMITMENTS.map((c) => ({ ...c })),
  },
  {
    id: "workday-9-5",
    label: "9–5",
    summary: "Standard workday with 15-minute prayers and evening Taraweeh",
    commitments: [
      { id: "p95-sleep", name: "Sleep", category: "sleep", start: hm(22, 30), end: hm(4, 30), flexible: false },
      { id: "p95-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "p95-fajr", name: "Fajr", category: "masjid", start: hm(5, 15), end: hm(5, 30), flexible: false },
      { id: "p95-nap", name: "Midday Nap", category: "sleep", start: hm(5, 45), end: hm(7, 45), flexible: true, earliest: hm(5, 30), latest: hm(8, 30) },
      { id: "p95-work", name: "Work", category: "work", start: hm(9, 0), end: hm(12, 45), flexible: false },
      { id: "p95-dhuhr", name: "Dhuhr", category: "masjid", start: hm(12, 45), end: hm(13, 0), flexible: false },
      { id: "p95-work2", name: "Work", category: "work", start: hm(13, 0), end: hm(16, 30), flexible: false },
      { id: "p95-asr", name: "Asr", category: "masjid", start: hm(16, 30), end: hm(16, 45), flexible: false },
      { id: "p95-workout", name: "Workout", category: "other", start: hm(17, 0), end: hm(17, 45), flexible: true, earliest: hm(16, 45), latest: hm(18, 15) },
      { id: "p95-maghrib", name: "Maghrib", category: "masjid", start: hm(18, 15), end: hm(18, 30), flexible: false },
      { id: "p95-iftar", name: "Iftar", category: "other", start: hm(18, 30), end: hm(19, 15), flexible: false },
      { id: "p95-isha", name: "Isha", category: "masjid", start: hm(20, 15), end: hm(20, 30), flexible: false },
      { id: "p95-taraweeh", name: "Taraweeh", category: "masjid", start: hm(20, 30), end: hm(21, 45), flexible: false },
    ],
  },
  {
    id: "student",
    label: "Student",
    summary: "Morning rest, classes, flexible workout & evening prayers",
    commitments: [
      { id: "pst-sleep", name: "Sleep", category: "sleep", start: hm(23, 0), end: hm(4, 30), flexible: false },
      { id: "pst-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "pst-fajr", name: "Fajr", category: "masjid", start: hm(5, 15), end: hm(5, 30), flexible: false },
      { id: "pst-nap", name: "Midday Nap", category: "sleep", start: hm(5, 45), end: hm(8, 15), flexible: true, earliest: hm(5, 30), latest: hm(9, 0) },
      { id: "pst-work", name: "Work", category: "work", start: hm(10, 0), end: hm(12, 45), flexible: false },
      { id: "pst-dhuhr", name: "Dhuhr", category: "masjid", start: hm(12, 45), end: hm(13, 0), flexible: false },
      { id: "pst-asr", name: "Asr", category: "masjid", start: hm(16, 30), end: hm(16, 45), flexible: false },
      { id: "pst-workout", name: "Workout", category: "other", start: hm(17, 0), end: hm(17, 45), flexible: true, earliest: hm(16, 45), latest: hm(18, 15) },
      { id: "pst-maghrib", name: "Maghrib", category: "masjid", start: hm(18, 15), end: hm(18, 30), flexible: false },
      { id: "pst-iftar", name: "Iftar", category: "other", start: hm(18, 30), end: hm(19, 15), flexible: false },
      { id: "pst-isha", name: "Isha", category: "masjid", start: hm(20, 15), end: hm(20, 30), flexible: false },
      { id: "pst-taraweeh", name: "Taraweeh", category: "masjid", start: hm(20, 30), end: hm(22, 0), flexible: false },
    ],
  },
  {
    id: "remote-flex",
    label: "Remote",
    summary: "Flexible work, midday nap & workout around prayer times",
    commitments: [
      { id: "prf-sleep", name: "Sleep", category: "sleep", start: hm(22, 30), end: hm(4, 30), flexible: false },
      { id: "prf-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "prf-fajr", name: "Fajr", category: "masjid", start: hm(5, 15), end: hm(5, 30), flexible: false },
      { id: "prf-work", name: "Work", category: "work", start: hm(8, 30), end: hm(12, 30), flexible: true, earliest: hm(7, 30), latest: hm(12, 45) },
      { id: "prf-dhuhr", name: "Dhuhr", category: "masjid", start: hm(12, 45), end: hm(13, 0), flexible: false },
      { id: "prf-nap", name: "Midday Nap", category: "sleep", start: hm(13, 30), end: hm(15, 30), flexible: true, earliest: hm(13, 0), latest: hm(16, 30) },
      { id: "prf-asr", name: "Asr", category: "masjid", start: hm(16, 30), end: hm(16, 45), flexible: false },
      { id: "prf-workout", name: "Workout", category: "other", start: hm(17, 0), end: hm(17, 45), flexible: true, earliest: hm(16, 45), latest: hm(18, 15) },
      { id: "prf-maghrib", name: "Maghrib", category: "masjid", start: hm(18, 15), end: hm(18, 30), flexible: false },
      { id: "prf-iftar", name: "Iftar", category: "other", start: hm(18, 30), end: hm(19, 15), flexible: false },
      { id: "prf-isha", name: "Isha", category: "masjid", start: hm(20, 15), end: hm(20, 30), flexible: false },
      { id: "prf-taraweeh", name: "Taraweeh", category: "masjid", start: hm(20, 30), end: hm(21, 45), flexible: false },
    ],
  },
];
