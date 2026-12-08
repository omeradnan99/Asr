import { EXAMPLE_COMMITMENTS } from "./defaults";
import type { Category, Commitment } from "./types";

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
    summary: "Split sleep, 6h workday, evening masjid",
    commitments: EXAMPLE_COMMITMENTS.map((c) => ({ ...c })),
  },
  {
    id: "workday-9-5",
    label: "9–5",
    summary: "Standard office hours, evening family & masjid",
    commitments: [
      { id: "p95-sleep", name: "Night sleep", category: "sleep", start: hm(23), end: hm(4, 30), flexible: false },
      { id: "p95-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "p95-nap-am", name: "Morning rest", category: "sleep", start: hm(5, 30), end: hm(7, 30), flexible: true, earliest: hm(5, 15), latest: hm(8, 15) },
      { id: "p95-work", name: "Work", category: "work", start: hm(9), end: hm(17), flexible: false },
      { id: "p95-iftar", name: "Iftar & family", category: "other", start: hm(18, 15), end: hm(19, 30), flexible: false },
      { id: "p95-masjid", name: "Tarawih at masjid", category: "masjid", start: hm(20, 30), end: hm(22), flexible: false },
    ],
  },
  {
    id: "student",
    label: "Student",
    summary: "Classes, flexible study blocks, afternoon rest",
    commitments: [
      { id: "pst-sleep", name: "Night sleep", category: "sleep", start: hm(23, 30), end: hm(4, 30), flexible: false },
      { id: "pst-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "pst-rest-am", name: "Morning sleep", category: "sleep", start: hm(5, 30), end: hm(8, 30), flexible: true, earliest: hm(5, 15), latest: hm(9, 30) },
      { id: "pst-classes", name: "Lectures & classes", category: "work", start: hm(10), end: hm(14), flexible: false },
      { id: "pst-study", name: "Study session", category: "work", start: hm(15), end: hm(17), flexible: true, earliest: hm(14), latest: hm(18) },
      { id: "pst-iftar", name: "Iftar", category: "other", start: hm(18, 15), end: hm(19, 15), flexible: false },
      { id: "pst-masjid", name: "Evening at masjid", category: "masjid", start: hm(20, 30), end: hm(22), flexible: false },
    ],
  },
  {
    id: "remote-flex",
    label: "Remote",
    summary: "Flexible deep work blocks & protected rest",
    commitments: [
      { id: "prf-sleep", name: "Night sleep", category: "sleep", start: hm(22, 45), end: hm(4, 30), flexible: false },
      { id: "prf-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
      { id: "prf-work-am", name: "Deep work", category: "work", start: hm(8, 30), end: hm(12, 30), flexible: true, earliest: hm(7, 30), latest: hm(13, 30) },
      { id: "prf-nap", name: "Midday rest", category: "sleep", start: hm(13), end: hm(15), flexible: true, earliest: hm(12, 30), latest: hm(16) },
      { id: "prf-work-pm", name: "Meetings & wrap-up", category: "work", start: hm(15), end: hm(17, 30), flexible: true, earliest: hm(14, 30), latest: hm(18) },
      { id: "prf-iftar", name: "Iftar with family", category: "other", start: hm(18, 15), end: hm(19, 15), flexible: false },
      { id: "prf-masjid", name: "Masjid", category: "masjid", start: hm(20, 30), end: hm(22), flexible: false },
    ],
  },
];

export const QUICK_ADD_TEMPLATES: { category: Category; label: string; name: string; defaultStart: number; defaultDuration: number; flexible: boolean }[] = [
  { category: "sleep", label: "Sleep", name: "Rest", defaultStart: hm(14), defaultDuration: 90, flexible: true },
  { category: "work", label: "Work", name: "Work block", defaultStart: hm(9), defaultDuration: 180, flexible: false },
  { category: "masjid", label: "Masjid", name: "Masjid", defaultStart: hm(20, 30), defaultDuration: 90, flexible: false },
  { category: "other", label: "Other", name: "Commitment", defaultStart: hm(18), defaultDuration: 60, flexible: false },
];
