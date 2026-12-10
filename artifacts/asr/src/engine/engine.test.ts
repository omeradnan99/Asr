import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTimeline, conflictMinutes, freeWindows, sleepMinutes, withinPermittedRange } from "./schedule";
import { formatCompact, formatDuration, formatMarginTime, formatRange, parseClock, spanMinutes, unionIntervals } from "./time";
import { refineSchedule } from "./optimizer";
import { EXAMPLE_COMMITMENTS } from "./defaults";
import { applyPrayerTimesToSchedule, calculatePrayerTimes } from "./prayers";
import { getSalahBlockReason, isWindowTask, WINDOW_TASKS } from "./activities";
import { buildScheduleFromQuiz, defaultQuizAnswers, detectWorkOverlaps } from "./quiz";
import { defaultState, loadState, resetState, saveState, STORAGE_KEY, parseState, type StorageLike } from "../store";
import type { Commitment } from "./types";

const hm = (h: number, m = 0) => h * 60 + m;
const fixed = (id: string, category: Commitment["category"], start: number, end: number): Commitment => ({
  id, name: id, category, start, end, flexible: false,
});

test("durations, including overnight", () => {
  assert.equal(spanMinutes(hm(9), hm(17)), 480);
  assert.equal(spanMinutes(hm(22), hm(6)), 480);
  assert.equal(spanMinutes(hm(5), hm(5)), 0);
  assert.equal(spanMinutes(-1, 20), 0);
  assert.equal(spanMinutes(hm(1), 1440), 0);
});

test("clock parsing and formatting", () => {
  assert.equal(parseClock("05:30"), 330);
  assert.equal(parseClock("24:00"), null);
  assert.equal(parseClock("7:5"), null);
  assert.equal(formatRange(hm(5, 30), hm(6, 15)), "5:30–6:15 AM");
  assert.equal(formatRange(hm(23), hm(1)), "11:00 PM–1:00 AM");
  assert.equal(formatDuration(90), "1 hour 30 minutes");
  assert.equal(formatCompact(225), "3h 45m");
  assert.equal(formatMarginTime(0), "12:00");
  assert.equal(formatMarginTime(0, true), "12:00 AM");
  assert.equal(formatMarginTime(hm(12, 0)), "12:00");
  assert.equal(formatMarginTime(hm(12, 0), true), "12:00 PM");
  assert.equal(formatMarginTime(hm(5, 15)), "5:15");
  assert.equal(formatMarginTime(hm(13, 5), true), "1:05 PM");
  assert.equal(formatMarginTime(-15), "11:45");
});

test("overnight sleep wraps and is one free-time-safe block", () => {
  const t = buildTimeline([fixed("s", "sleep", hm(22), hm(6))], 15);
  assert.equal(t.sleepMinutes, 480);
  assert.equal(t.freeMinutes, 960);
  const sleepSeg = t.segments.find((s) => s.kind === "sleep")!;
  assert.equal(sleepSeg.start, hm(22));
  assert.equal(sleepSeg.duration, 480);
  assert.equal(sleepSeg.end, hm(22) + 480);
});

test("segments always account for exactly 1,440 minutes", () => {
  for (const list of [[], EXAMPLE_COMMITMENTS, [fixed("a", "work", 0, hm(23, 59))]]) {
    const t = buildTimeline(list, 15);
    assert.equal(t.segments.reduce((n, s) => n + s.duration, 0), 1440);
    assert.equal(t.occupiedMinutes + t.freeMinutes, 1440);
  }
});

test("overlaps are never double counted and are flagged", () => {
  const list = [fixed("a", "work", hm(9), hm(12)), fixed("b", "other", hm(11), hm(13))];
  const t = buildTimeline(list, 15);
  assert.equal(t.occupiedMinutes, 240);
  assert.equal(conflictMinutes(list), 60);
  assert.equal(t.conflicts[0].minutes, 60);
  assert.ok(t.segments.some((s) => s.kind === "conflict" && s.duration === 60));
  assert.equal(t.segments.reduce((n, s) => n + s.duration, 0), 1440);
});

test("adjacent commitments leave no gap and no conflict", () => {
  const list = [fixed("a", "work", hm(9), hm(12)), fixed("b", "other", hm(12), hm(13))];
  const t = buildTimeline(list, 15);
  assert.equal(t.conflicts.length, 0);
  assert.equal(unionIntervals([{ start: 0, end: 10 }, { start: 10, end: 20 }]).length, 1);
  assert.equal(t.occupiedMinutes, 240);
});

test("free windows: wrap-around merge and meaningful threshold", () => {
  const list = [fixed("a", "work", hm(1), hm(23)), fixed("b", "other", hm(23, 10), hm(23, 50))];
  const w = freeWindows(list, 15);
  const wrap = w.find((x) => x.start === hm(23, 50))!;
  assert.equal(wrap.duration, 70);
  assert.equal(wrap.end, hm(25));
  const short = w.find((x) => x.start === hm(23))!;
  assert.equal(short.duration, 10);
  assert.equal(short.meaningful, false);
  const t = buildTimeline(list, 15);
  assert.equal(t.freeMinutes, 80);
  assert.equal(t.meaningfulMinutes, 70);
  assert.equal(t.longestMinutes, 70);
});

test("empty and fully occupied schedules", () => {
  const empty = buildTimeline([], 15);
  assert.equal(empty.freeMinutes, 1440);
  assert.equal(empty.windows.length, 1);
  assert.equal(empty.windows[0].duration, 1440);
  const full = buildTimeline(
    [fixed("a", "work", 0, hm(12)), fixed("b", "sleep", hm(12), 0 + 1439), fixed("c", "other", 1439, 0)],
    15,
  );
  assert.equal(full.freeMinutes, 0);
  assert.equal(full.windows.length, 0);
  assert.equal(full.meaningfulMinutes, 0);
});

test("invalid commitments are ignored by the engine", () => {
  const t = buildTimeline([fixed("zero", "work", hm(5), hm(5))], 15);
  assert.equal(t.freeMinutes, 1440);
});

test("split sleep is summed without double counting", () => {
  const list = [fixed("n", "sleep", hm(23), hm(4)), fixed("nap", "sleep", hm(14), hm(15)), fixed("n2", "sleep", hm(3), hm(5))];
  assert.equal(sleepMinutes(list), 6 * 60 + 60);
});

test("example schedule is clean and has a sensible total", () => {
  const t = buildTimeline(EXAMPLE_COMMITMENTS, 15);
  assert.equal(t.conflicts.length, 0);
  assert.equal(t.sleepMinutes, 480);
  assert.ok(t.meaningfulMinutes > 0);
  assert.ok(t.longestMinutes >= 180);
  const prayers = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  for (const name of prayers) {
    const p = EXAMPLE_COMMITMENTS.find((c) => c.name === name);
    assert.ok(p, `${name} is included`);
    assert.equal(spanMinutes(p.start, p.end), 0, `${name} defaults to a 0-minute marker`);
  }
});

test("optimizer keeps fixed commitments, ranges, durations and sleep", () => {
  const before = EXAMPLE_COMMITMENTS;
  const r = refineSchedule(before, { sleepTargetMinutes: 480, minWindowMinutes: 15 });
  assert.ok(["improved", "no_improvement"].includes(r.status));
  r.proposed.forEach((c, i) => {
    assert.equal(spanMinutes(c.start, c.end), spanMinutes(before[i].start, before[i].end));
    if (!c.flexible) {
      assert.equal(c.start, before[i].start);
      assert.equal(c.end, before[i].end);
    } else {
      assert.ok(withinPermittedRange(c), `${c.name} stays in range`);
      assert.equal(c.start % 15, 0);
    }
  });
  assert.ok(sleepMinutes(r.proposed) >= sleepMinutes(before));
  assert.equal(conflictMinutes(r.proposed), 0);
  const a = buildTimeline(r.original, 15);
  const b = buildTimeline(r.proposed, 15);
  assert.ok(b.longestMinutes >= a.longestMinutes);
  assert.ok(b.meaningfulMinutes >= a.meaningfulMinutes);
});

test("optimizer consolidates gaps when it safely can", () => {
  const list: Commitment[] = [
    fixed("sleep", "sleep", hm(22), hm(6)),
    fixed("work", "work", hm(9), hm(12)),
    { id: "errand", name: "Errand", category: "other", start: hm(14), end: hm(15), flexible: true, earliest: hm(12), latest: hm(17) },
    fixed("masjid", "masjid", hm(17), hm(22)),
  ];
  const r = refineSchedule(list, { sleepTargetMinutes: 480, minWindowMinutes: 15 });
  assert.equal(r.status, "improved");
  const before = buildTimeline(list, 15).longestMinutes;
  const after = buildTimeline(r.proposed, 15).longestMinutes;
  assert.ok(after > before);
  assert.ok(withinPermittedRange(r.proposed[2]));
});

test("optimizer handles ranges that wrap past midnight", () => {
  const list: Commitment[] = [
    fixed("sleep", "sleep", hm(1), hm(9)),
    fixed("work", "work", hm(10), hm(18)),
    { id: "late", name: "Late task", category: "other", start: hm(23), end: hm(23, 45), flexible: true, earliest: hm(21), latest: hm(1) },
  ];
  const r = refineSchedule(list, { sleepTargetMinutes: 480, minWindowMinutes: 15 });
  r.proposed.forEach((c) => assert.ok(withinPermittedRange(c)));
  assert.equal(sleepMinutes(r.proposed), 480);
});

test("optimizer never reduces sleep and refuses when sleep is below target", () => {
  const list: Commitment[] = [
    fixed("sleep", "sleep", hm(0), hm(5)),
    { id: "t", name: "Task", category: "other", start: hm(6), end: hm(7), flexible: true, earliest: hm(5), latest: hm(9) },
  ];
  const r = refineSchedule(list, { sleepTargetMinutes: 480, minWindowMinutes: 15 });
  assert.equal(r.status, "sleep_below_target");
  assert.equal(r.changes.length, 0);
});

test("optimizer reports no improvement honestly", () => {
  const list: Commitment[] = [fixed("sleep", "sleep", hm(22), hm(6)), fixed("work", "work", hm(9), hm(17))];
  const r = refineSchedule(list, { sleepTargetMinutes: 480, minWindowMinutes: 15 });
  assert.equal(r.status, "no_improvement");
  assert.deepEqual(r.proposed, r.original);
});

test("optimizer rejects invalid input", () => {
  assert.equal(refineSchedule([], { sleepTargetMinutes: 480, minWindowMinutes: 15 }).status, "invalid");
  const bad = [{ ...fixed("x", "work", 10, 10) }];
  assert.equal(refineSchedule(bad, { sleepTargetMinutes: 0, minWindowMinutes: 15 }).status, "invalid");
});

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
}

test("local persistence round-trips and resets", () => {
  const storage = memoryStorage();
  const state = defaultState();
  state.commitments.push(fixed("custom", "work", hm(13), hm(14)));
  state.settings.sleepTargetMinutes = 420;
  state.isExample = false;
  assert.equal(saveState(storage, state), true);
  const loaded = loadState(storage);
  assert.equal(loaded.commitments.length, state.commitments.length);
  assert.equal(loaded.settings.sleepTargetMinutes, 420);
  assert.equal(loaded.isExample, false);
  assert.equal(resetState(storage).isExample, true);
  assert.equal(storage.data[STORAGE_KEY], undefined);
});

test("corrupt or unavailable storage falls back to the example", () => {
  assert.equal(loadState(memoryStorage({ [STORAGE_KEY]: "{not json" })).isExample, true);
  assert.equal(loadState(null).isExample, true);
  const throwing: StorageLike = {
    getItem() { throw new Error("denied"); },
    setItem() { throw new Error("quota"); },
    removeItem() { throw new Error("denied"); },
  };
  assert.equal(loadState(throwing).isExample, true);
  assert.equal(saveState(throwing, defaultState()), false);
  const s = parseState(JSON.stringify({ commitments: [{ id: 1 }, { id: "a", name: "x", category: "work", start: 5, end: 5, flexible: false }], settings: { sleepTargetMinutes: 99999 } }));
  assert.equal(s.commitments.length, 0);
  assert.equal(s.settings.sleepTargetMinutes, 480);
});

test("offline prayer calculator produces chronological times and Hanafi Asr/Dhuhr shift", () => {
  const date = new Date(2026, 2, 15); // March 15, 2026 (Ramadan)
  const standard = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "standard",
    date,
    tzOffsetHours: -5,
  });
  const hanafi = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "hanafi",
    date,
    tzOffsetHours: -5,
  });
  assert.ok(standard.Fajr < standard.Dhuhr);
  assert.ok(standard.Dhuhr < standard.Asr);
  assert.ok(standard.Asr < standard.Maghrib);
  assert.ok(standard.Maghrib < standard.Isha);
  // Hanafi Asr is strictly later than Standard Asr (~40-65 minutes later)
  assert.ok(hanafi.Asr - standard.Asr >= 30 && hanafi.Asr - standard.Asr <= 90);
  // Hanafi Dhuhr carries the post-zenith precaution margin
  assert.ok(hanafi.Dhuhr >= standard.Dhuhr);

  const withCustomAsr = EXAMPLE_COMMITMENTS.map((c) =>
    c.name === "Asr" ? { ...c, end: c.start + 20 } : c,
  );
  const updated = applyPrayerTimesToSchedule(withCustomAsr, hanafi);
  const asr = updated.find((c) => c.name === "Asr")!;
  assert.equal(asr.start, hanafi.Asr);
  assert.equal(spanMinutes(asr.start, asr.end), 20);
  const fajr = updated.find((c) => c.name === "Fajr")!;
  assert.equal(fajr.start, hanafi.Fajr);
  assert.equal(spanMinutes(fajr.start, fajr.end), 0);
});

test("guided questionnaire builds a conflict-free schedule with chosen prayer duration", () => {
  const prayers = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "hanafi",
    date: new Date(2026, 2, 15),
    tzOffsetHours: -5,
  });
  const answers = defaultQuizAnswers(prayers);
  assert.equal(answers.prayerDuration, 15);
  const schedule = buildScheduleFromQuiz(answers, prayers);
  const timeline = buildTimeline(schedule, 15);
  assert.equal(timeline.conflicts.length, 0);
  for (const name of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const) {
    const p = schedule.find((c) => c.name === name);
    assert.ok(p, `${name} scheduled`);
    assert.equal(spanMinutes(p.start, p.end), 15);
  }
  assert.ok(timeline.meaningfulMinutes > 0);

  // Custom 30-minute prayer duration applies to all five prayers and shifts Iftar/Taraweeh cleanly
  const longer = buildScheduleFromQuiz({ ...answers, prayerDuration: 30 }, prayers);
  for (const name of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const) {
    const p = longer.find((c) => c.name === name)!;
    assert.equal(spanMinutes(p.start, p.end), 30);
  }
  assert.equal(buildTimeline(longer, 15).conflicts.length, 0);
});

test("work pauses cleanly around Midday Nap with zero conflict", () => {
  const prayers = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "standard",
    date: new Date(2026, 2, 15),
    tzOffsetHours: -5,
  });
  const answers = {
    ...defaultQuizAnswers(prayers),
    hasWork: true,
    workStart: 9 * 60,
    workEnd: 17 * 60,
    hasNap: true,
    napStart: 14 * 60,
    napDuration: 45,
    hasWorkout: false,
  };
  const schedule = buildScheduleFromQuiz(answers, prayers);
  const timeline = buildTimeline(schedule, 15);
  assert.equal(timeline.conflicts.length, 0);
  assert.ok(schedule.some((c) => c.name === "Midday Nap" && c.start === 14 * 60));
});

test("detectWorkOverlaps flags Suhoor/Fajr and Iftar/Maghrib overlaps", () => {
  const prayers = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "standard",
    date: new Date(2026, 2, 15),
    tzOffsetHours: -5,
  });
  // Daytime work extending through Maghrib/Iftar
  const eveningFlags = detectWorkOverlaps(
    { ...defaultQuizAnswers(prayers), workStart: 12 * 60, workEnd: 20 * 60 },
    prayers,
  );
  assert.deepEqual(
    eveningFlags.map((f) => f.kind),
    ["iftar_maghrib"],
  );

  // Overnight shift overlapping Suhoor/Fajr
  const overnightFlags = detectWorkOverlaps(
    { ...defaultQuizAnswers(prayers), workStart: 23 * 60, workEnd: 7 * 60 },
    prayers,
  );
  assert.deepEqual(
    overnightFlags.map((f) => f.kind),
    ["suhoor_fajr"],
  );
});

test("guided setup answers round-trip through local persistence", () => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };
  const prayers = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "standard",
    date: new Date(2026, 2, 15),
    tzOffsetHours: -5,
  });
  const quizAnswers = { ...defaultQuizAnswers(prayers), hasNap: true, napDuration: 45, hasCommute: true, commuteMinutes: 30 };
  const saved = { ...defaultState(), isExample: false, quizAnswers };
  assert.equal(saveState(storage, saved), true);
  const loaded = loadState(storage);
  assert.deepEqual(loaded.quizAnswers, quizAnswers);
});

test("work commute toggle adds before/after commute blocks and flags commute overlaps", () => {
  const prayers = calculatePrayerTimes({
    lat: 41.8781,
    lng: -87.6298,
    method: "ISNA",
    school: "standard",
    date: new Date(2026, 2, 15),
    tzOffsetHours: -5,
  });
  const base = defaultQuizAnswers(prayers);
  const withoutCommute = buildScheduleFromQuiz({ ...base, hasCommute: false }, prayers);
  assert.equal(withoutCommute.filter((c) => c.name === "Commute").length, 0);

  const withCommute = buildScheduleFromQuiz(
    { ...base, hasWork: true, workStart: hm(9), workEnd: hm(17), hasCommute: true, commuteMinutes: 30 },
    prayers,
  );
  const commutes = withCommute.filter((c) => c.name === "Commute");
  assert.equal(commutes.length, 2);
  assert.equal(commutes[0].start, hm(8, 30));
  assert.equal(commutes[0].end, hm(9, 0));
  assert.equal(commutes[1].start, hm(17, 0));
  assert.equal(commutes[1].end, hm(17, 30));

  const withLongCommute = buildScheduleFromQuiz(
    { ...base, hasWork: true, workStart: hm(9), workEnd: hm(16), hasCommute: true, commuteMinutes: 90 },
    prayers,
  );
  const longCommutes = withLongCommute.filter((c) => c.name === "Commute");
  assert.equal(longCommutes.length, 2);
  assert.equal(longCommutes[0].start, hm(7, 30));
  assert.equal(longCommutes[0].end, hm(9, 0));
  assert.equal(longCommutes[1].start, hm(16, 0));
  assert.equal(longCommutes[1].end, hm(17, 30));

  // Work ends 15 min before Maghrib, so a 30-min commute home overlaps Maghrib/Iftar
  const flags = detectWorkOverlaps(
    {
      ...base,
      hasWork: true,
      workStart: hm(10),
      workEnd: prayers.Maghrib - 15,
      hasCommute: true,
      commuteMinutes: 30,
    },
    prayers,
  );
  assert.deepEqual(flags.map((f) => f.kind), ["iftar_maghrib"]);
});

test("window tasks are Dhikr, Salah, Quran and Salah is blocked 30 min before Dhuhr and between Dhuhr and Asr", () => {
  assert.deepEqual(WINDOW_TASKS.map((t) => t.name), ["Dhikr", "Salah", "Quran"]);
  assert.equal(isWindowTask("Dhikr"), true);
  assert.equal(isWindowTask("Salah"), true);
  assert.equal(isWindowTask("Quran"), true);
  assert.equal(isWindowTask("Asr"), false);

  const prayers = { dhuhr: hm(12, 45), asr: hm(16, 30) };

  // 10 PM window: allowed
  assert.equal(getSalahBlockReason(hm(22, 0), hm(22, 30), prayers), null);
  // Overnight window: allowed
  assert.equal(getSalahBlockReason(hm(23, 0), hm(1, 0), prayers), null);
  // Ends exactly 30 min before Dhuhr (12:15): allowed
  assert.equal(getSalahBlockReason(hm(11, 45), hm(12, 15), prayers), null);
  // Within 30 min before Dhuhr: blocked
  assert.equal(getSalahBlockReason(hm(12, 15), hm(12, 45), prayers), "before_dhuhr");
  assert.equal(getSalahBlockReason(hm(12, 0), hm(12, 20), prayers), "before_dhuhr");
  // Between Dhuhr and Asr: blocked
  assert.equal(getSalahBlockReason(hm(13, 0), hm(13, 30), prayers), "between_dhuhr_and_asr");
  assert.equal(getSalahBlockReason(hm(16, 0), hm(16, 30), prayers), "between_dhuhr_and_asr");
  // Spans both 30 min before Dhuhr and between Dhuhr and Asr: blocked (both)
  assert.equal(getSalahBlockReason(hm(12, 0), hm(13, 30), prayers), "both");
  // Starts at Asr: allowed
  assert.equal(getSalahBlockReason(hm(16, 30), hm(17, 0), prayers), null);
});
