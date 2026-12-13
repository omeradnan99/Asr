import { refineSchedule } from "./optimizer";
import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultState } from "../store";
import { buildTimeline } from "./schedule";
import { fitsOpening, liveStatus, todayOpenings } from "./today";
const { commitments } = defaultState();
const day = buildTimeline(commitments, 15);
test("remaining minutes shrink during a break, then earlier breaks are read-only", () => {
  const at = (minute: number) => todayOpenings(day, commitments, minute);
  assert.equal(at(0).remaining, 495);
  assert.equal(at(360).remaining, 450);
  assert.equal(at(360).upcoming[0].start, 360);
  assert.equal(at(510).earlier.length, 1);
  assert.equal(at(510).remaining, 300);
  assert.equal(at(1349).remaining, 1);
  assert.equal(at(1350).remaining, 0);
  assert.equal(at(1439).earlier.length, 6);
});
test("a wrapped break counts only the part within this date", () => {
  const items = [{ ...commitments[0], start: 60, end: 1380 }];
  const t = buildTimeline(items, 15);
  const open = todayOpenings(t, items, 30);
  assert.deepEqual(
    open.upcoming.map((w) => [w.start, w.end]),
    [
      [30, 60],
      [1380, 1440],
    ],
  );
  assert.equal(open.remaining, 90);
  assert.equal(todayOpenings(t, items, 1430).remaining, 10);
  assert.equal(todayOpenings(buildTimeline([], 15), [], 720).remaining, 720);
});
test("live readout recognizes markers, overnight sleep, work and breaks", () => {
  assert.match(liveStatus(commitments, 60).title, /Sleep/);
  assert.match(liveStatus(commitments, 315).title, /Fajr/);
  assert.match(liveStatus(commitments, 490).detail, /20 minutes until Work/);
  assert.match(liveStatus(commitments, 510).title, /Work/);
  assert.match(liveStatus(commitments, 760).detail, /Dhuhr/);
});
test("window additions cannot cross either boundary, including midnight", () => {
  assert.equal(fitsOpening(500, 550, 490, 550), true);
  assert.equal(fitsOpening(489, 550, 490, 550), false);
  assert.equal(fitsOpening(500, 551, 490, 550), false);
  assert.equal(fitsOpening(1430, 0, 1380, 0), true);
  assert.equal(fitsOpening(1430, 1, 1380, 0), false);
});

test("Today does not rearrange finished or active plans", () => {
  const result = refineSchedule(commitments, {
    ...defaultState().settings,
    now: 1050,
  });
  assert.deepEqual(result.proposed, commitments);
});
