import { useMemo, useState } from "react";
import { Radial, segmentLabel, type PrayerMark } from "../components/Radial";
import { buildTimeline } from "../engine/schedule";
import { formatCompact, formatDuration, formatRange } from "../engine/time";
import { useCountUp, useNowMinutes } from "../hooks";
import { PRAYER_NAMES, skyColorAt, type SkyAnchors } from "../sky";
import type { Commitment } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  anchors: SkyAnchors;
  onMakeMoreRoom: () => void;
  onEditCommitment: (c: Commitment) => void;
  onAddInWindow: (start: number, end: number) => void;
  onOpenPlan: () => void;
}

function poeticWindowTitle(startMinute: number): string {
  const h = Math.floor(startMinute / 60);
  if (h < 5) return "Quiet of the night";
  if (h < 8) return "A quiet morning";
  if (h < 11) return "Morning space";
  if (h < 13) return "A midday pause";
  if (h < 16) return "Room to breathe";
  if (h < 17) return "Afternoon pause";
  if (h < 18) return "Late afternoon calm";
  if (h < 20) return "Before nightfall";
  if (h < 22) return "A moment of stillness";
  return "Late night quiet";
}

export function Today({ state, anchors, onMakeMoreRoom, onEditCommitment, onAddInWindow, onOpenPlan }: Props) {
  const { commitments, settings, isExample } = state;
  const now = useNowMinutes();
  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );
  const [selected, setSelected] = useState<number | null>(null);

  const safeSelected = selected !== null && selected < timeline.segments.length ? selected : null;
  const seg = safeSelected !== null ? timeline.segments[safeSelected] : undefined;

  const selectedCommitment = useMemo(() => {
    if (!seg || seg.kind === "free" || seg.names.length !== 1) return null;
    return commitments.find((c) => c.name === seg.names[0]) ?? null;
  }, [seg, commitments]);

  const meaningful = timeline.windows.filter((w) => w.meaningful);
  const counted = useCountUp(timeline.meaningfulMinutes);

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
    const idx = timeline.segments.findIndex((s) => s.kind === "free" && s.start === start);
    if (idx >= 0) setSelected((cur) => (cur === idx ? null : idx));
  };

  return (
    <div className="screen today-layout">
      <div className="today-centerpiece">
        {isExample && (
          <p className="quiet-note">
            Example day ·{" "}
            <button type="button" className="inline-action" onClick={onOpenPlan}>
              Make it yours
            </button>
          </p>
        )}

        <Radial
          timeline={timeline}
          selected={safeSelected}
          onSelect={setSelected}
          now={now}
          anchors={anchors}
          prayerMarks={prayerMarks}
        >
          <div className="hero-time" aria-hidden="true">{formatCompact(Math.round(counted))}</div>
          <div className="sr-only" aria-live="polite">
            {formatCompact(timeline.meaningfulMinutes)} available for what matters.
          </div>
          <div className="hero-caption" aria-hidden="true">Available for what matters.</div>
        </Radial>

        {/* Quiet inline readout directly on the atmosphere */}
        <div className="segment-readout" aria-live="polite">
          {seg ? (
            <>
              <div className="readout-title">
                {seg.kind === "free"
                  ? poeticWindowTitle(seg.start)
                  : seg.kind === "conflict"
                    ? `Overlap: ${seg.names.join(" & ")}`
                    : seg.names.join(" · ")}
              </div>
              <div className="readout-meta">
                <span>
                  {formatRange(seg.start, seg.end)} · {formatDuration(seg.duration)}
                </span>
                {selectedCommitment && (
                  <button
                    type="button"
                    className="inline-action"
                    onClick={() => onEditCommitment(selectedCommitment)}
                  >
                    Edit
                  </button>
                )}
                {seg.kind === "free" && (
                  <button
                    type="button"
                    className="inline-action"
                    onClick={() => onAddInWindow(seg.start, seg.end)}
                  >
                    + Add here
                  </button>
                )}
                {seg.kind === "conflict" && (
                  <button type="button" className="inline-action" onClick={onOpenPlan}>
                    Resolve in Plan
                  </button>
                )}
              </div>
              <span className="sr-only">{segmentLabel(seg)}</span>
            </>
          ) : (
            <p className="readout-hint">Tap any part of the ring to inspect its time.</p>
          )}
        </div>
      </div>

      <div className="today-editorial">
        {(timeline.conflicts.length > 0 || sleepShort) && (
          <div className="quiet-alert" role="status">
            {timeline.conflicts.length > 0 && (
              <p>
                {timeline.conflicts.map((c) => `${c.a} and ${c.b}`).join("; ")} overlap.{" "}
                <button type="button" className="inline-action" onClick={onOpenPlan}>
                  Adjust in Plan
                </button>
              </p>
            )}
            {sleepShort && (
              <p>
                Planned sleep is {formatCompact(timeline.sleepMinutes)}, below your {formatCompact(settings.sleepTargetMinutes)} target.
              </p>
            )}
          </div>
        )}

        <section className="windows-panel" aria-label="Available windows today">
          <div className="windows-panel-head">
            <span className="panel-eyebrow">Open windows today</span>
            <span className="panel-pill">
              {meaningful.length === 0
                ? "None today"
                : `${meaningful.length} ${meaningful.length === 1 ? "opening" : "openings"}`}
            </span>
          </div>
          {meaningful.length === 0 ? (
            <p className="editorial-empty">
              No uninterrupted openings of {formatDuration(settings.minWindowMinutes)} or more today.
            </p>
          ) : (
            <div className="windows-editorial">
              {meaningful.map((w, i) => {
                const isSelected = seg?.kind === "free" && seg.start === w.start;
                const isLongest = w.duration === timeline.longestMinutes;
                const midpoint = w.start + w.duration / 2;
                return (
                  <button
                    key={w.start}
                    type="button"
                    className={`editorial-window ${isLongest ? "is-longest" : ""} ${isSelected ? "is-selected" : ""}`}
                    style={{ "--i": i } as React.CSSProperties}
                    aria-pressed={isSelected}
                    onClick={() => selectWindow(w.start)}
                  >
                    <span
                      className="window-dot"
                      style={{ backgroundColor: skyColorAt(midpoint, anchors) }}
                      aria-hidden="true"
                    />
                    <span className="window-text">
                      <span className="editorial-window-head">
                        <span className="editorial-window-title">{poeticWindowTitle(w.start)}</span>
                        {isLongest && <span className="window-tag">Longest</span>}
                      </span>
                      <span className="editorial-window-time">{formatRange(w.start, w.end)}</span>
                    </span>
                    <span className="window-duration">{formatCompact(w.duration)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="today-cta">
          <button type="button" className="glass-primary" onClick={onMakeMoreRoom}>
            Make more room
          </button>
        </div>
      </div>
    </div>
  );
}
