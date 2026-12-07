import type { Commitment, Settings } from "./types";

const hm = (h: number, m = 0) => h * 60 + m;

/** Editable example routine. Clearly presented as example data until the user edits it. */
export const EXAMPLE_COMMITMENTS: Commitment[] = [
  { id: "ex-sleep-night", name: "Night sleep", category: "sleep", start: hm(22, 30), end: hm(4, 30), flexible: false },
  { id: "ex-suhoor", name: "Suhoor", category: "other", start: hm(4, 30), end: hm(5, 15), flexible: false },
  { id: "ex-commute-am", name: "Commute", category: "other", start: hm(8, 15), end: hm(9), flexible: false },
  { id: "ex-work", name: "Work", category: "work", start: hm(9), end: hm(15), flexible: false },
  { id: "ex-commute-pm", name: "Commute home", category: "other", start: hm(15), end: hm(15, 45), flexible: false },
  {
    id: "ex-nap",
    name: "Afternoon rest",
    category: "sleep",
    start: hm(15, 45),
    end: hm(17, 45),
    flexible: true,
    earliest: hm(15, 45),
    latest: hm(18, 15),
  },
  { id: "ex-iftar", name: "Iftar with family", category: "other", start: hm(18, 15), end: hm(19, 15), flexible: false },
  {
    id: "ex-house",
    name: "Household tasks",
    category: "other",
    start: hm(19, 30),
    end: hm(20, 30),
    flexible: true,
    earliest: hm(19, 15),
    latest: hm(20, 45),
  },
  { id: "ex-masjid", name: "Evening at the masjid", category: "masjid", start: hm(20, 45), end: hm(22, 15), flexible: false },
];

export const DEFAULT_SETTINGS: Settings = {
  sleepTargetMinutes: 480,
  minWindowMinutes: 15,
  ramadanDays: 30,
};
