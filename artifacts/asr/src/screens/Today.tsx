import { useMemo, useState } from "react";
import { Radial, segmentLabel } from "../components/Radial";
import { TimeSlider } from "../components/TimeSlider";
import { KIND_SWATCH } from "../colors";
import { KIND_LABEL, buildTimeline, windowLabel } from "../engine/schedule";
import { formatCompact, formatDuration, formatRange, formatTime, mod, spanMinutes } from "../engine/time";
import { useNowMinutes } from "../hooks";
import type { Commitment, SegmentKind } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  goPlan: (selectId?: string, prefillFree?: { start: number; duration: number }) => void;
  goRefine: () => void;
  onUpdateCommitment: (c: Commitment) => void;
}

const LEGEND_KINDS: SegmentKind[] = ["sleep", "work", "masjid", "other", "free"];

export function Today({ state, goPlan, goRefine, onUpdateCommitment }: Props) {
  const { commitments, settings, isExample } = state;
  const now = useNowMinutes();
  const timeline = useMemo(() => buildTimeline(commitments, settings.minWindowMinutes), [commitments, settings.minWindowMinutes]);
  const [selected, setSelected] = useState<number | null>(null);
  const [filterKind, setFilterKind] = useState<SegmentKind | null>(null);

  const safeSelected = selected !== null && selected < timeline.segments.length ? selected : null;
  const seg = safeSelected !== null ? timeline.segments[safeSelected] : undefined;

  const selectedCommitment = useMemo(() => {
    if (!seg || seg.kind === "free" || seg.names.length !== 1) return null;
    return commitments.find((c) => c.name === seg.names[0]) ?? null;
  }, [seg, commitments]);

  const meaningful = timeline.windows.filter((w) => w.meaningful);
  const minor = timeline.windows.filter((w) => !w.meaningful);
  const minorTotal = minor.reduce((n, w) => n + w.duration, 0);
  const sleepShort = timeline.sleepMinutes < settings.sleepTargetMinutes;

  const selectWindow = (start: number) => {
    const idx = timeline.segments.findIndex((s) => s.kind === "free" && s.start === start);
    if (idx >= 0) {
      setFilterKind(null);
      setSelected((cur) => (cur === idx ? null : idx));
    }
  };

  const nudgeSelectedStart = (newStart: number) => {
    if (!selectedCommitment) return;
    const dur = spanMinutes(selectedCommitment.start, selectedCommitment.end);
    const nextStart = mod(newStart);
    const nextEnd = mod(nextStart + dur);
    if (selectedCommitment.flexible) {
      const shift = newStart - selectedCommitment.start;
      onUpdateCommitment({
        ...selectedCommitment,
        start: nextStart,
        end: nextEnd,
        earliest: mod((selectedCommitment.earliest ?? selectedCommitment.start) + shift),
        latest: mod((selectedCommitment.latest ?? selectedCommitment.end) + shift),
      });
    } else {
      onUpdateCommitment({ ...selectedCommitment, start: nextStart, end: nextEnd });
    }
  };

  return (
    <div className="screen stage-split today-stage">
      {/* Left: Hero 24h Interactive Ring */}
      <div className="stage-visual">
        {isExample && (
          <div className="pill-banner">
            <span>Example schedule</span>
            <button className="pill-banner-btn" onClick={() => goPlan()}>Customize in Plan →</button>
          </div>
        )}

        <Radial
          timeline={timeline}
          selected={safeSelected}
          onSelect={(idx) => {
            setFilterKind(null);
            setSelected(idx);
          }}
          highlightKind={filterKind}
          now={now}
        >
          <div className="hero-number" aria-live="polite">{formatCompact(timeline.meaningfulMinutes)}</div>
          <div className="hero-caption">Available for what matters.</div>
          <div className="hero-sub">Potential personal time</div>
        </Radial>

        <div className="legend-pills" role="group" aria-label="Spotlight a category on the ring">
          {LEGEND_KINDS.map((k) => {
            const active = filterKind === k;
            return (
              <button
                key={k}
                type="button"
                className={`legend-pill ${active ? "active" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  setSelected(null);
                  setFilterKind((cur) => (cur === k ? null : k));
                }}
              >
                <i className={`swatch ${k === "free" ? "free" : ""}`} style={{ background: KIND_SWATCH[k] }} />
                <span>{k === "free" ? "Personal time" : KIND_LABEL[k]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Inspector + Windows + Action */}
      <div className="stage-panel">
        <div className="glass-card inspector-card" aria-live="polite">
          {seg ? (
            <div className="seg-detail">
              <div className="seg-detail-head">
                <div>
                  <div className="eyebrow">
                    <i className="swatch inline" style={{ background: KIND_SWATCH[seg.kind] }} />
                    {seg.kind === "conflict" ? "Overlap" : KIND_LABEL[seg.kind]}
                  </div>
                  <div className="seg-title">
                    {seg.kind === "free" ? windowLabel(seg.start) : seg.names.join(" · ")}
                  </div>
                  <div className="seg-meta">
                    {formatRange(seg.start, seg.end)} · {formatDuration(seg.duration)}
                  </div>
                </div>
                <button className="icon-close" onClick={() => setSelected(null)} aria-label="Clear selection">×</button>
              </div>

              {selectedCommitment && (
                <div className="quick-nudge">
                  <TimeSlider
                    compact
                    label="Shift start time"
                    valueLabel={formatTime(selectedCommitment.start)}
                    min={0}
                    max={1425}
                    step={15}
                    value={selectedCommitment.start}
                    onChange={nudgeSelectedStart}
                    accent={KIND_SWATCH[selectedCommitment.category]}
                  />
                  <div className="seg-actions">
                    <button className="link-sm" onClick={() => goPlan(selectedCommitment.id)}>Full edit in Plan →</button>
                  </div>
                </div>
              )}

              {seg.kind === "free" && (
                <div className="seg-actions">
                  <button
                    className="link-sm"
                    onClick={() => goPlan(undefined, { start: seg.start, duration: Math.min(120, Math.max(15, Math.floor(seg.duration / 15) * 15)) })}
                  >
                    + Add a block in this window
                  </button>
                </div>
              )}

              {seg.kind === "conflict" && (
                <div className="seg-actions">
                  <button className="link-sm" onClick={() => goPlan()}>Resolve overlap in Plan →</button>
                </div>
              )}
              <span className="sr-only">{segmentLabel(seg)}</span>
            </div>
          ) : (
            <div className="kpi-strip">
              <div className="kpi">
                <span className="eyebrow">Sleep</span>
                <span className={`kpi-val ${sleepShort ? "warn" : ""}`}>{formatCompact(timeline.sleepMinutes)}</span>
                <span className="kpi-sub">of {formatCompact(settings.sleepTargetMinutes)} target</span>
              </div>
              <div className="kpi">
                <span className="eyebrow">Longest window</span>
                <span className="kpi-val accent">{formatCompact(timeline.longestMinutes)}</span>
                <span className="kpi-sub">{meaningful.length} {meaningful.length === 1 ? "window" : "windows"} today</span>
              </div>
              <div className="kpi">
                <span className="eyebrow">Committed</span>
                <span className="kpi-val">{formatCompact(timeline.occupiedMinutes)}</span>
                <span className="kpi-sub">Click ring to inspect</span>
              </div>
            </div>
          )}
        </div>

        {(timeline.conflicts.length > 0 || sleepShort) && (
          <div className="notice compact-notice" role="status">
            {timeline.conflicts.length > 0 && (
              <p>
                Overlap: {timeline.conflicts.map((c) => `${c.a} & ${c.b}`).join("; ")}.{" "}
                <button className="link-inline" onClick={() => goPlan()}>Fix in Plan</button>
              </p>
            )}
            {sleepShort && (
              <p>
                Sleep is {formatCompact(timeline.sleepMinutes)} (target {formatCompact(settings.sleepTargetMinutes)}). Asr protects sleep first.
              </p>
            )}
          </div>
        )}

        <section className="glass-card windows-card" aria-labelledby="windows-h">
          <div className="card-head">
            <h2 id="windows-h" className="eyebrow">Your windows today</h2>
            {minor.length > 0 && (
              <span className="small">{minor.length} short {minor.length === 1 ? "gap" : "gaps"} ({formatCompact(minorTotal)}) omitted</span>
            )}
          </div>

          {meaningful.length === 0 ? (
            <p className="empty-inline">No uninterrupted windows of {formatDuration(settings.minWindowMinutes)} or more.</p>
          ) : (
            <div className="window-grid">
              {meaningful.map((w) => {
                const isLongest = w.duration === timeline.longestMinutes;
                const isSelected = seg?.kind === "free" && seg.start === w.start;
                return (
                  <button
                    key={w.start}
                    type="button"
                    className={`window-chip ${isLongest ? "long" : ""} ${isSelected ? "selected" : ""}`}
                    onClick={() => selectWindow(w.start)}
                  >
                    <div className="window-chip-top">
                      <span className="window-chip-label">{windowLabel(w.start)}</span>
                      <span className="window-chip-dur">{formatCompact(w.duration)}</span>
                    </div>
                    <div className="window-chip-time">{formatRange(w.start, w.end)}</div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="stage-actions">
          <button className="primary" onClick={goRefine}>Refine my day</button>
          <button className="ghost" onClick={() => goPlan()}>Edit schedule</button>
        </div>
      </div>
    </div>
  );
}
