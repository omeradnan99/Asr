import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildTimeline } from "./engine/schedule";
import { defaultState, parseState } from "./store";
import { compareDays } from "./engine/comparison";
import { commuteLength, saveEntry } from "./engine/edit";
import { refineSchedule } from "./engine/optimizer";
import {
  buildScheduleFromQuiz,
  defaultQuizAnswers,
  restoreMorning,
} from "./engine/quiz";
import { DEFAULT_ANCHORS } from "./sky";
import { Today } from "./screens/Today";
import { Ribbon } from "./components/Ribbon";
import { ScheduleQuiz } from "./components/ScheduleQuiz";
import { Refine } from "./screens/Refine";
import type { Commitment } from "./engine/types";

const noop = () => {};
const work = (id: string, start: number, end: number): Commitment => ({
  id,
  start,
  end,
  category: "work",
  name: "Work",
  flexible: false,
});
const timeline = (...entries: Commitment[]) => buildTimeline(entries, 15);

test("comparison identifies the real afternoon gain, not an increase in total time", () => {
  const state = defaultState();
  const result = refineSchedule(state.commitments, state.settings);
  const before = timeline(...result.original),
    after = timeline(...result.proposed);
  assert.equal(before.meaningfulMinutes, after.meaningfulMinutes);
  assert.equal(before.sleepMinutes, after.sleepMinutes);
  assert.deepEqual(compareDays(before, after), {
    heading: "A longer afternoon opening",
    value: "+1h 30m",
    detail: "1h → 2h 30m",
    ranges: "4:00–5:00 PM → 3:00–5:30 PM",
  });
  const html = renderToStaticMarkup(
    createElement(Refine, {
      state,
      anchors: DEFAULT_ANCHORS,
      onClose: noop,
      onPlan: noop,
      onAccept: noop,
    }),
  );
  assert.match(html, /\+1h 30m/);
  assert.match(html, /Apply changes/);
  assert.deepEqual(state, defaultState());
});

test("overlaps take priority, merged openings avoid false gains and overnight ranges compare correctly", () => {
  const a = work("a", 60, 240),
    b = work("b", 180, 360);
  const noOverlap = timeline(a, { ...b, start: 240 });
  assert.equal(compareDays(timeline(a, b), noOverlap).value, "1h");
  const split = timeline(a, work("c", 480, 600));
  assert.equal(compareDays(split, timeline(a)).heading, "A new opening");
  assert.equal(
    compareDays(timeline(work("a", 60, 1320)), timeline(work("a", 120, 1320)))
      .value,
    "+1h",
  );
});

test("Today shows the remaining total and all five prayer labels at midnight", () => {
  const html = renderToStaticMarkup(
    createElement(Today, {
      now: 0,
      state: defaultState(),
      anchors: DEFAULT_ANCHORS,
      onOpenPlan: noop,
      onTomorrow: noop,
      onEditCommitment: noop,
      onSetup: noop,
      onAddInWindow: noop,
      onMakeMoreRoom: noop,
    }),
  );
  assert.match(html, /8h 15m/);
  assert.match(html, /Free time left/);
  assert.equal((html.match(/button-window-/g) ?? []).length, 6);
  for (const name of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"])
    assert.ok(html.includes(`>${name}</text>`));
});

test("adjacent, overlapping and overnight repeated entries retain their identities and distinct edit controls", () => {
  const entries = [
    work("first", 1320, 0),
    work("second", 0, 120),
    work("third", 60, 180),
  ];
  const day = timeline(...entries);
  assert.deepEqual(
    day.segments.map((s) => s.ids),
    [["second"], ["second", "third"], ["third"], [], ["first"]],
  );
  const html = renderToStaticMarkup(
    createElement(Ribbon, {
      timeline: day,
      commitments: entries,
      expandedKey: "conflict-60-second,third",
      anchors: DEFAULT_ANCHORS,
      onToggleExpand: noop,
      onAddInGap: noop,
      onEditCommitment: noop,
    }),
  );
  assert.match(html, /edit-second/);
  assert.match(html, /edit-third/);
  assert.doesNotMatch(html, /edit-first/);
});

test("setup retains custom prayer and 90-minute commute settings, and editing a split workday does not duplicate travel", () => {
  const prayers = {
    Fajr: 330,
    Dhuhr: 720,
    Asr: 900,
    Maghrib: 1050,
    Isha: 1160,
  };
  const quizAnswers = {
    ...defaultQuizAnswers(prayers),
    prayerDuration: 20,
    hasCommute: true,
    commuteMinutes: 90,
  };
  const commitments = buildScheduleFromQuiz(quizAnswers, prayers);
  const state = parseState(
    JSON.stringify({
      ...defaultState(),
      isExample: false,
      quizAnswers,
      commitments,
    }),
  );
  const html = renderToStaticMarkup(
    createElement(ScheduleQuiz, {
      settings: state.settings,
      replacing: true,
      initialAnswers: state.quizAnswers,
      onComplete: noop,
    }),
  );
  assert.match(html, /aria-pressed="true" data-testid="button-prayer-20"/);
  const middle = state.commitments.find((c) => c.id === "q-work-2")!;
  assert.equal(commuteLength(state.commitments, middle), 90);
  const unchanged = saveEntry(state.commitments, middle, 90);
  assert.deepEqual(unchanged, state.commitments);
  const edited = saveEntry(unchanged, middle, 45);
  assert.deepEqual(
    edited.filter((c) => c.name === "Commute").map((c) => [c.start, c.end]),
    [
      [465, 510],
      [990, 1035],
    ],
  );
  assert.equal(
    saveEntry(edited, middle, null).filter((c) => c.name === "Commute").length,
    0,
  );
});

test("unlinked commute immediately before work is not deleted by work edits", () => {
  const shift = work("shift", 400, 600);
  const commute = { ...work("independent", 355, 400), name: "Commute" };
  assert.deepEqual(saveEntry([commute, shift], shift, null), [commute, shift]);
});

test("location opens with saved preferences summarized and the day preview deferred", () => {
  const html = renderToStaticMarkup(
    createElement(ScheduleQuiz, {
      settings: { ...defaultState().settings, juristicSchool: "hanafi" },
      replacing: true,
      onComplete: noop,
    }),
  );
  assert.match(html, /Hanafi · 15 min/);
  assert.match(html, /aria-expanded="false" aria-controls="prayer-controls"/);
  assert.equal((html.match(/class="quiz-prayer-item"/g) ?? []).length, 5);
  assert.doesNotMatch(
    html,
    /status-day-estimate|button-detect-city|quiz-steps/,
  );
});

test("automatic wake follows Suhoor, Fajr and midnight even for previously saved custom times", () => {
  const prayers = {
    Fajr: 345,
    Dhuhr: 720,
    Asr: 900,
    Maghrib: 1050,
    Isha: 1160,
  };
  const initial = defaultQuizAnswers(prayers);
  const earlier = restoreMorning({ ...initial, suhoorDuration: 60 }, prayers);
  assert.equal(earlier.wakeUp, 285);
  assert.equal(
    restoreMorning({ ...earlier, suhoorDuration: 0 }, prayers).wakeUp,
    345,
  );
  assert.equal(restoreMorning(earlier, { ...prayers, Fajr: 30 }).wakeUp, 1410);
  const manual = { ...initial, wakeUp: 240, autoWake: false };
  const saved = parseState(
    JSON.stringify({ ...defaultState(), quizAnswers: manual }),
  ).quizAnswers!;
  const next = { ...prayers, Fajr: 390 };
  const moved = restoreMorning(saved, next);
  assert.equal(moved.wakeUp, 345);
  assert.equal(
    buildScheduleFromQuiz(moved, next).find((c) => c.name === "Sleep")?.end,
    345,
  );
});

test("School keeps prayer breaks and travel through edits and saving; No work removes both rides", () => {
  const prayers = {
    Fajr: 345,
    Dhuhr: 720,
    Asr: 900,
    Maghrib: 1050,
    Isha: 1160,
  };
  const school = {
    ...defaultQuizAnswers(prayers),
    dayActivity: "School" as const,
    hasCommute: true,
    commuteMinutes: 30,
  };
  const day = buildScheduleFromQuiz(school, prayers);
  const saved = parseState(
    JSON.stringify({
      ...defaultState(),
      isExample: false,
      commitments: day,
      quizAnswers: school,
    }),
  );
  assert.equal(saved.quizAnswers?.dayActivity, "School");
  const classes = saved.commitments.filter((c) => c.name === "School");
  assert.deepEqual(
    classes.map((c) => [c.start, c.end]),
    [
      [510, 720],
      [735, 900],
      [915, 990],
    ],
  );
  assert.equal(commuteLength(day, classes[1]), 30);
  assert.deepEqual(
    saveEntry(day, classes[1], 15)
      .filter((c) => c.name === "Commute")
      .map((c) => [c.start, c.end]),
    [
      [495, 510],
      [990, 1005],
    ],
  );
  const off = buildScheduleFromQuiz(
    { ...school, hasWork: false, hasNap: true },
    prayers,
  );
  assert.ok(!off.some((c) => c.category === "work"));
  assert.ok(off.some((c) => c.name === "Midday Nap"));
  assert.ok(off.some((c) => c.name === "Dhuhr"));
});
