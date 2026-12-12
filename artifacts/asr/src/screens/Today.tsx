import { useMemo, useRef, useState } from "react";
import { Radial, segmentLabel, type PrayerMark } from "../components/Radial";
import { buildTimeline } from "../engine/schedule";
import { formatCompact, formatDuration, formatRange } from "../engine/time";
import { useNowMinutes } from "../hooks";
import {
  PRAYER_NAMES,
  prayerAnchorLabel,
  skyColorAt,
  type SkyAnchors,
} from "../sky";
import type { Commitment } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  anchors: SkyAnchors;
  onMakeMoreRoom: () => void;
  onEditCommitment: (c: Commitment) => void;
  onAddInWindow: (start: number, end: number) => void;
  onSetup: () => void;
  onOpenPlan: () => void;
}

export function Today({
  state,
  anchors,
  onMakeMoreRoom,
  onEditCommitment,
  onAddInWindow,
  onOpenPlan,
  onSetup,
}: Props) {
  const { commitments, settings, isExample } = state;
  const now = useNowMinutes();
  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );
  const [selected, setSelected] = useState<{
    index: number;
    fromRow: boolean;
    day: typeof timeline;
  } | null>(null);
  const safeSelected = selected?.day === timeline ? selected.index : null;
  const select = (index: number | null, fromRow = false) =>
    setSelected(index === null ? null : { index, day: timeline, fromRow });
  const seg =
    safeSelected !== null ? timeline.segments[safeSelected] : undefined;
  const owners = commitments.filter((c) => seg?.ids.includes(c.id));
  const meaningful = timeline.windows.filter((w) => w.meaningful);
  const add = (start: number, end: number) =>
    onAddInWindow(start, end - start === 1440 ? 30 : end);
  const revealNextAction = useRef(false);
  const reveal = (node: HTMLButtonElement | null) => {
    if (node && revealNextAction.current) {
      node.scrollIntoView({ block: "nearest" });
      revealNextAction.current = false;
    }
  };

  // The five prayers as marks on the dial, taken from the schedule itself.
  const prayerMarks = useMemo<PrayerMark[]>(
    () =>
      PRAYER_NAMES.flatMap((name) => {
        const c = commitments.find((x) => x.name === name);
        return c ? [{ name, minute: c.start }] : [];
      }),
    [commitments],
  );
  const sleepShort = timeline.sleepMinutes < settings.sleepTargetMinutes;

  const selectWindow = (start: number) => {
    const idx = timeline.segments.findIndex(
      (s) => s.kind === "free" && s.start === start,
    );
    revealNextAction.current = idx >= 0 && safeSelected !== idx;
    if (idx >= 0) select(safeSelected === idx ? null : idx, true);
  };

  return (
    <div className="screen today-layout">
      <div className="today-centerpiece">
        {isExample && (
          <p className="quiet-note">
            Example day ·{" "}
            <button type="button" className="inline-action" onClick={onSetup}>
              Make it yours
            </button>
          </p>
        )}

        <Radial
          timeline={timeline}
          selected={safeSelected}
          onSelect={select}
          now={now}
          anchors={anchors}
          prayerMarks={prayerMarks}
        >
          <div className="hero-time" aria-hidden="true">
            {formatCompact(timeline.meaningfulMinutes)}
          </div>
          <div className="sr-only" aria-live="polite">
            {formatCompact(timeline.meaningfulMinutes)} open today.
          </div>
          <div className="hero-caption" aria-hidden="true">
            Open today
          </div>
        </Radial>

        {/* Quiet inline readout directly on the atmosphere */}
        <div className="segment-readout" aria-live="polite">
          {seg ? (
            <>
              <div className="readout-title">
                {seg.kind === "free"
                  ? formatRange(seg.start, seg.end)
                  : seg.kind === "conflict"
                    ? `Overlap: ${seg.names.join(" & ")}`
                    : seg.names.join(" · ")}
              </div>
              <div className="readout-meta">
                <span>
                  {seg.kind === "free"
                    ? `${prayerAnchorLabel(seg.start, seg.end, anchors)} · ${formatDuration(seg.duration)}`
                    : `${formatRange(seg.start, seg.end)} · ${formatDuration(seg.duration)}`}
                </span>
                {owners.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`button-edit-${c.id}`}
                    className="inline-action"
                    onClick={() => onEditCommitment(c)}
                  >
                    {owners.length > 1
                      ? `Edit ${c.name} · ${formatRange(c.start, c.end)}`
                      : "Edit"}
                  </button>
                ))}
                {seg.kind === "free" && !selected?.fromRow && (
                  <button
                    type="button"
                    className="inline-action"
                    onClick={() => add(seg.start, seg.end)}
                  >
                    + Add here
                  </button>
                )}
              </div>
              <span className="sr-only">{segmentLabel(seg)}</span>
            </>
          ) : (
            <p className="readout-hint">
              Select a time on the dial for details.
            </p>
          )}
        </div>
      </div>

      <div className="today-editorial">
        {(timeline.conflicts.length > 0 || sleepShort) && (
          <div className="quiet-alert" role="status">
            {timeline.conflicts.length > 0 && (
              <p>
                {timeline.conflicts.map((c) => `${c.a} and ${c.b}`).join("; ")}{" "}
                overlap.{" "}
                <button
                  type="button"
                  className="inline-action"
                  onClick={onOpenPlan}
                >
                  Adjust in Plan
                </button>
              </p>
            )}
            {sleepShort && (
              <p>
                Planned sleep is {formatCompact(timeline.sleepMinutes)}, below
                your {formatCompact(settings.sleepTargetMinutes)} target.{" "}
                <button className="inline-action" onClick={onOpenPlan}>
                  Edit sleep
                </button>
              </p>
            )}
          </div>
        )}

        <section className="windows-panel" aria-label="Available windows today">
          <div className="windows-panel-head">
            <h1 className="panel-eyebrow">Open windows</h1>
            <span className="panel-pill">{meaningful.length}</span>
          </div>
          {meaningful.length === 0 ? (
            <p className="editorial-empty">
              No uninterrupted openings of{" "}
              {formatDuration(settings.minWindowMinutes)} or more today.{" "}
              <button className="inline-action" onClick={onOpenPlan}>
                Review plan
              </button>
            </p>
          ) : (
            <div className="windows-editorial">
              {meaningful.map((w) => {
                const isSelected =
                  seg?.kind === "free" && seg.start === w.start;
                const isLongest = w.duration === timeline.longestMinutes;
                const midpoint = w.start + w.duration / 2;
                return (
                  <div className="window-row" key={w.start}>
                    <button
                      data-testid={`button-window-${w.start}`}
                      type="button"
                      className={`editorial-window ${isLongest ? "is-longest" : ""} ${isSelected ? "is-selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => selectWindow(w.start)}
                    >
                      <span
                        className="window-dot"
                        style={{
                          backgroundColor: skyColorAt(midpoint, anchors),
                        }}
                        aria-hidden="true"
                      />
                      <span className="window-text">
                        <span className="editorial-window-head">
                          <span className="editorial-window-title">
                            {w.duration === 1440
                              ? "All day"
                              : formatRange(w.start, w.end)}
                          </span>
                        </span>
                        <span className="editorial-window-time">
                          {prayerAnchorLabel(w.start, w.end, anchors)}
                        </span>
                      </span>
                      <span className="window-duration">
                        {formatCompact(w.duration)}
                        {isLongest && meaningful.length > 1 && (
                          <span className="window-tag">Longest</span>
                        )}
                      </span>
                    </button>
                    {isSelected && selected?.fromRow && (
                      <button
                        type="button"
                        ref={reveal}
                        className="inline-action window-add"
                        data-testid={`add-window-${w.start}`}
                        onClick={() => add(w.start, w.end)}
                      >
                        + Add here
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="today-cta">
          <button
            type="button"
            className="glass-primary"
            onClick={onMakeMoreRoom}
          >
            Make more room
          </button>
        </div>
      </div>
    </div>
  );
}
