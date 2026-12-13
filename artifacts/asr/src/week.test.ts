import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultState, STORAGE_KEY } from "./store";
import {
  dateFor,
  copyDay,
  loadDays,
  weekDates,
  WEEK_KEY,
  solarInput,
  emptyDay,
} from "./week";
import { CITIES, calculatePrayerTimes, duhaWindow } from "./engine/prayers";
import { buildScheduleFromQuiz, defaultQuizAnswers } from "./engine/quiz";
import { buildTimeline } from "./engine/schedule";
import { getActivityDef } from "./engine/activities";

test("seven local dates span a year boundary and preserve a previous single-day plan", () => {
  const dates = weekDates("2026-12-30");
  assert.equal(dates.length, 7);
  assert.equal(dates[6], "2027-01-05");
  const original = { ...defaultState(), isExample: false };
  const items = new Map([[STORAGE_KEY, JSON.stringify(original)]]);
  const storage = {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  };
  const days = loadDays(storage, dates[0]);
  assert.deepEqual(days[dates[0]].commitments, original.commitments);
  days[dates[1]] = emptyDay(original, dates[1]);
  storage.setItem(WEEK_KEY, JSON.stringify(days));
  const reloaded = loadDays(storage, dates[1]);
  assert.equal(reloaded[dates[1]].commitments.length, 5);
  assert.deepEqual(reloaded[dates[0]].commitments, original.commitments);
});
test("copy keeps named tasks, optionally includes invitations, moves prayers, breaks and Suhoor across DST", () => {
  const settings = { ...defaultState().settings, location: CITIES[3] };
  const times = calculatePrayerTimes(
    solarInput(settings, dateFor("2026-03-06"))!,
  );
  const quizAnswers = defaultQuizAnswers(times);
  const commitments = buildScheduleFromQuiz(quizAnswers, times);
  for (const name of ["Get Together", "Math class", "Ishraq/Duha"])
    commitments.push({
      id: name,
      name,
      start: 380,
      end: 395,
      category: "other",
      flexible: false,
    });
  const source = { settings, quizAnswers, commitments, isExample: false };
  const key = "2026-03-10",
    input = solarInput(settings, dateFor(key))!,
    target = calculatePrayerTimes(input);
  const copy = copyDay(source, key);
  const byName = (n: string) => copy.commitments.find((c) => c.name === n);
  assert.notEqual(target.Fajr, times.Fajr);
  assert.equal(byName("Fajr")?.start, target.Fajr);
  assert.equal(byName("Suhoor")?.end, target.Fajr);
  assert.equal(byName("Get Together"), undefined);
  assert.ok(
    copyDay(source, key, true).commitments.some(
      (c) => c.name === "Get Together",
    ),
  );
  assert.equal(getActivityDef("Math class").name, "Custom");
  assert.equal(byName("Math class")?.start, 380);
  assert.equal(byName("Ishraq/Duha")?.start, duhaWindow(input)?.start);
  assert.equal(commitments.at(-1)?.start, 380);
  assert.ok(
    !buildTimeline(copy.commitments, 15).conflicts.some(
      (c) => [c.a, c.b].includes("Work") && [c.a, c.b].includes("Dhuhr"),
    ),
  );
});
test("Duha bounds vary by date, end before Dhuhr, and reject missing sunrise", () => {
  const input = solarInput(
    { ...defaultState().settings, location: CITIES[3] },
    dateFor("2026-06-15"),
  )!;
  const window = duhaWindow(input)!;
  assert.ok(
    window.start < window.end && window.end < calculatePrayerTimes(input).Dhuhr,
  );
  assert.notEqual(
    window.start,
    duhaWindow({ ...input, date: dateFor("2026-12-15") })?.start,
  );
  assert.equal(duhaWindow({ ...input, lat: 89 }), null);
});
