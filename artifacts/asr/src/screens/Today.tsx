import { useMemo, useState } from "react";
import { Radial } from "../components/Radial";
import { segmentLabel } from "../components/Radial";
import { KIND_SWATCH } from "../colors";
import { KIND_LABEL, buildTimeline, windowLabel } from "../engine/schedule";
import { formatCompact, formatDuration, formatRange } from "../engine/time";
import { useNowMinutes } from "../hooks";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  goPlan: () => void;
  goRefine: () => void;
}

export function Today({ state, goPlan, goRefine }: Props) {
  const { commitments, settings, isExample } = state;
  const now = useNowMinutes();
  const timeline = useMemo(() => buildTimeline(commitments, settings.minWindowMinutes), [commitments, settings.minWindowMinutes]);
  const [selected, setSelected] = useState<number | null>(null);
  const seg = selected !== null ? timeline.segments[selected] : undefined;

  const meaningful = timeline.windows.filter((w) => w.meaningful);
  const minor = timeline.windows.filter((w) => !w.meaningful);
  const minorTotal = minor.reduce((n, w) => n + w.duration, 0);
  const sleepShort = timeline.sleepMinutes < settings.sleepTargetMinutes;

  return (
    <div className="screen">
      <header>
        <h1 className="wordmark">Asr</h1>
        <p className="tagline">Make time for what matters.</p>
      </header>

      {isExample && (
        <p className="example-note">
          <span>Example schedule, ready to edit.</span>
          <button className="link" onClick={goPlan}>Make it yours</button>
        </p>
      )}

      <Radial timeline={timeline} selected={selected} onSelect={setSelected} now={now}>
        <div className="hero-number" aria-live="polite">{formatCompact(timeline.meaningfulMinutes)}</div>
        <div className="hero-caption">Available for what matters.</div>
        <div className="hero-sub">Potential personal time</div>
      </Radial>

      <div className="legend" aria-label="Legend">
        {(["sleep", "work", "masjid", "other", "free"] as const).map((k) => (
          <span key={k}>
            <i className={`swatch ${k === "free" ? "free" : ""}`} style={{ background: KIND_SWATCH[k] }} />
            {k === "free" ? "Personal time" : KIND_LABEL[k]}
          </span>
        ))}
      </div>

      <div className="readout" aria-live="polite">
        {seg ? (
          <>
            <div className="name">{seg.kind === "conflict" ? "Overlap" : KIND_LABEL[seg.kind]}</div>
            <div className="meta">
              {formatRange(seg.start, seg.end)} · {formatDuration(seg.duration)}
            </div>
            {seg.kind !== "free" && <div className="meta">{seg.names.join(" · ")}</div>}
            <span className="sr-only">{segmentLabel(seg)}</span>
          </>
        ) : (
          <p className="hint">Select a segment to see its time.</p>
        )}
      </div>

      {(timeline.conflicts.length > 0 || sleepShort) && (
        <div className="notice" role="status">
          {timeline.conflicts.length > 0 && (
            <p>
              Some commitments overlap ({timeline.conflicts.map((c) => `${c.a} and ${c.b}, ${formatDuration(c.minutes)}`).join("; ")}).
              Overlapping time is counted once.{" "}
              <button className="link" onClick={goPlan}>Review in Plan</button>
            </p>
          )}
          {sleepShort && (
            <p>
              Planned sleep is {formatCompact(timeline.sleepMinutes)}, below your {formatCompact(settings.sleepTargetMinutes)} target.
              Asr will not trade sleep for time.
            </p>
          )}
        </div>
      )}

      <section className="windows" aria-labelledby="windows-h">
        <h2 id="windows-h" className="eyebrow">Your windows today</h2>
        {meaningful.length === 0 ? (
          <p className="none">No uninterrupted windows of {formatDuration(settings.minWindowMinutes)} or more.</p>
        ) : (
          meaningful.map((w) => (
            <div key={w.start} className={`window ${w.duration === timeline.longestMinutes ? "long" : ""}`}>
              <div className="label">{windowLabel(w.start)}</div>
              <div className="time">
                {formatRange(w.start, w.end)} · {formatDuration(w.duration)}
              </div>
            </div>
          ))
        )}
        {minor.length > 0 && (
          <p className="small" style={{ marginTop: 18 }}>
            {minor.length} shorter {minor.length === 1 ? "gap" : "gaps"}, {formatDuration(minorTotal)} in total, are not counted.
          </p>
        )}
      </section>

      <div className="cta">
        <button className="primary" onClick={goRefine}>Refine my day</button>
      </div>
    </div>
  );
}
