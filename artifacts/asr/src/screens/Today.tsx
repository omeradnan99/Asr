import { useNowMinutes } from "../hooks";
import { useMemo, useState } from "react";
import { Radial } from "../components/Radial";
import { buildTimeline } from "../engine/schedule";
import {
  formatCompact,
  formatDuration,
  formatRange,
  formatTime,
} from "../engine/time";
import { todayOpenings, liveStatus, type Opening } from "../engine/today";

import { PRAYER_NAMES, type SkyAnchors } from "../sky";
import type { Commitment } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  now?: number;
  state: AppState;
  anchors: SkyAnchors;
  onMakeMoreRoom: () => void;
  onEditCommitment: (c: Commitment) => void;
  onAddInWindow: (start: number, end: number) => void;
  onSetup: () => void;
  onOpenPlan: () => void;
  onTomorrow: () => void;
}

export function Today({
  now: fixedMinute,
  state,
  anchors,
  onMakeMoreRoom,
  onEditCommitment,
  onAddInWindow,
  onOpenPlan,
  onTomorrow,
  onSetup,
}: Props) {
  const { commitments, settings, isExample } = state;
  const minute = useNowMinutes();
  const now = fixedMinute ?? Math.floor(minute);

  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );
  const [selection, setSelection] = useState<{
    day: typeof timeline;
    index: number;
  } | null>(null);
  const [total, setTotal] = useState(false);
  const index = selection?.day === timeline ? selection.index : null;
  const selected = index === null ? null : timeline.segments[index];
  const owners = commitments.filter((c) => selected?.ids.includes(c.id));
  const prayerMarks = PRAYER_NAMES.flatMap((name) => {
    const prayer = commitments.find((c) => c.name === name);
    return prayer ? [{ name, minute: prayer.start }] : [];
  });
  const { upcoming, earlier, remaining } = todayOpenings(
    timeline,
    commitments,
    now,
  );
  const status = liveStatus(commitments, now);
  const currentGap =
    selected?.kind === "free"
      ? upcoming.find((w) => w.segmentStart === selected.start)
      : undefined;
  const add = (w: Opening) => onAddInWindow(w.start, w.end);
  const short = timeline.sleepMinutes < settings.sleepTargetMinutes;
  const conflicts = timeline.conflicts;
  const sleep = commitments.find((c) => c.name === "Sleep");
  const canRefine =
    remaining > 0 &&
    !short &&
    commitments.some((c) => c.flexible && c.start > now && c.end > c.start);
  const summary = total ? timeline.meaningfulMinutes : remaining;
  const row = (w: Opening, past = false) => {
    const length = w.end - w.start;
    const range = length === 1440 ? "All day" : formatRange(w.start, w.end);
    const content = (
      <>
        <span className="opening-label">
          {w.label}
          <small>{range}</small>
        </span>
        <span className="opening-duration">
          {formatCompact(length).replace("h 0", "h ").replace("m", " min")}
        </span>
      </>
    );
    return past ? (
      <div key={w.start} className="opening past">
        {content}
      </div>
    ) : (
      <button
        type="button"
        key={w.start}
        className="opening"
        data-testid={`button-window-${w.start}`}
        aria-label={`Add an activity ${w.label}, ${range}, ${formatDuration(length)}`}
        onClick={() => add(w)}
      >
        {content}
        <span className="opening-plus" aria-hidden="true">
          +
        </span>
      </button>
    );
  };
  return (
    <div className="screen today-layout">
      <div className="today-centerpiece">
        <p className="today-date">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
          {isExample && " · Example day"}
        </p>
        <Radial
          timeline={timeline}
          selected={index}
          onSelect={(i) =>
            setSelection(i === null ? null : { index: i, day: timeline })
          }
          now={now}
          anchors={anchors}
          prayerMarks={prayerMarks}
        >
          <button
            type="button"
            className="dial-total"
            aria-pressed={total}
            onClick={() => setTotal((v) => !v)}
            aria-label={`${formatDuration(summary)} ${total ? "free today" : "free time left"}. Show ${total ? "remaining time" : "full day total"}`}
          >
            <span className="hero-time">{formatCompact(summary)}</span>
            <span className="hero-caption">
              {total ? "Total free time" : "Free time left"}
            </span>
          </button>
        </Radial>
        <div className="segment-readout" aria-live="polite">
          {selected ? (
            <>
              <div className="readout-title">
                {selected.kind === "free"
                  ? "Free time"
                  : selected.names.join(" & ")}
              </div>
              <div className="readout-meta">
                {selected.duration === 1440
                  ? "All day"
                  : formatRange(selected.start, selected.end)}
                {owners.map((c) => (
                  <button
                    key={c.id}
                    className="inline-action"
                    data-testid={`button-edit-${c.id}`}
                    onClick={() => onEditCommitment(c)}
                  >
                    Edit{" "}
                    {owners.length > 1
                      ? `${c.name} · ${formatTime(c.start)}`
                      : ""}
                  </button>
                ))}
                {currentGap && (
                  <button
                    className="inline-action"
                    onClick={() => add(currentGap)}
                  >
                    + Add here
                  </button>
                )}
                <button
                  className="readout-close"
                  aria-label="Return to current time"
                  onClick={() => setSelection(null)}
                >
                  ×
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="readout-title">{status.title}</div>
              <div className="readout-meta">{status.detail}</div>
            </>
          )}
        </div>
      </div>
      <section className="today-editorial" aria-label="Today’s free time">
        <div className="free-heading">
          <h1 className="editorial-heading">Free time</h1>
          {isExample && (
            <button className="inline-action" onClick={onSetup}>
              Create my schedule
            </button>
          )}
        </div>
        {conflicts.length > 0 ? (
          <div className="today-warning" role="status">
            <span>
              {conflicts[0].a} and {conflicts[0].b} overlap by{" "}
              {formatDuration(conflicts[0].minutes)}.
            </span>
            <button className="inline-action" onClick={onOpenPlan}>
              {conflicts.length > 1
                ? `Review ${conflicts.length} overlaps`
                : "Adjust schedule"}
            </button>
          </div>
        ) : (
          short && (
            <div className="today-warning" role="status">
              <span>
                {formatCompact(timeline.sleepMinutes)} of sleep · Goal:{" "}
                {formatCompact(settings.sleepTargetMinutes)}
              </span>
              <button
                className="inline-action"
                onClick={() => (sleep ? onEditCommitment(sleep) : onOpenPlan)}
              >
                {sleep ? "Edit bedtime" : "Plan sleep"}
              </button>
            </div>
          )
        )}
        <div className="opening-list">{upcoming.map((w) => row(w))}</div>
        {!remaining && (
          <p className="editorial-empty">
            {timeline.freeMinutes === 0
              ? "Your day is full."
              : `No more ${settings.minWindowMinutes}-minute breaks today.`}
          </p>
        )}
        {earlier.length > 0 && (
          <details className="earlier-times">
            <summary>
              <span>Show earlier times</span>
              <span>Hide earlier times</span>
            </summary>
            {earlier.map((w) => row(w, true))}
          </details>
        )}
        <div className="today-cta">
          {canRefine && (
            <button
              type="button"
              className="glass-primary"
              onClick={onMakeMoreRoom}
            >
              {conflicts.length ? "Find more free time" : "Find a longer break"}
            </button>
          )}
          <button
            type="button"
            className={canRefine ? "tomorrow-link" : "glass-primary"}
            onClick={onTomorrow}
          >
            View tomorrow’s plan <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    </div>
  );
}
