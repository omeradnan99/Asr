import { useMemo, useState } from "react";
import { TimeBar } from "../components/TimeBar";
import { buildTimeline } from "../engine/schedule";
import { refineSchedule } from "../engine/optimizer";
import { formatCompact, formatDuration, formatRange } from "../engine/time";
import type { Commitment, Settings } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  onAccept: (proposed: Commitment[]) => void;
  onSettings: (s: Partial<Settings>) => void;
  onClose: () => void;
}

const WINDOW_OPTIONS = [15, 30, 45, 60];

export function Refine({ state, onAccept, onSettings, onClose }: Props) {
  const { commitments, settings } = state;
  const [highlightName, setHighlightName] = useState<string | null>(null);

  const result = useMemo(
    () => refineSchedule(commitments, { sleepTargetMinutes: settings.sleepTargetMinutes, minWindowMinutes: settings.minWindowMinutes }),
    [commitments, settings.sleepTargetMinutes, settings.minWindowMinutes],
  );
  const before = useMemo(() => buildTimeline(result.original, settings.minWindowMinutes), [result, settings.minWindowMinutes]);
  const after = useMemo(() => buildTimeline(result.proposed, settings.minWindowMinutes), [result, settings.minWindowMinutes]);
  const improved = result.status === "improved";
  const count = (t: typeof before) => t.windows.filter((w) => w.meaningful).length;

  return (
    <div className="screen refine-stage">
      <div className="refine-head">
        <div>
          <button className="back-pill" onClick={onClose}>← Today</button>
          <h1 className="title compact-title">Refine my day</h1>
          <p className="lede compact-lede" role="status">{result.message}</p>
        </div>

        <div className="toolbar-group">
          <span className="eyebrow">Min window</span>
          <div className="pill-row">
            {WINDOW_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                className={`mini-pill ${settings.minWindowMinutes === m ? "active" : ""}`}
                onClick={() => onSettings({ minWindowMinutes: m })}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Before / After Bars */}
      <div className="glass-card bars-card">
        <div className="bar-block">
          <div className="bar-head">
            <span className="eyebrow">Your routine</span>
            <span className="small">{formatCompact(before.meaningfulMinutes)} across {count(before)} {count(before) === 1 ? "window" : "windows"}</span>
          </div>
          <TimeBar
            timeline={before}
            label={`Your routine. ${formatCompact(before.meaningfulMinutes)} available.`}
            highlightName={highlightName}
            onSelectSegment={(seg) => {
              const nm = seg.names[0] ?? null;
              setHighlightName((cur) => (cur === nm ? null : nm));
            }}
          />
        </div>

        {improved && (
          <div className="bar-block">
            <div className="bar-head">
              <span className="eyebrow accent-text">Refined routine</span>
              <span className="small">{formatCompact(after.meaningfulMinutes)} across {count(after)} {count(after) === 1 ? "window" : "windows"}</span>
            </div>
            <TimeBar
              timeline={after}
              label={`Refined routine. ${formatCompact(after.meaningfulMinutes)} available.`}
              highlightName={highlightName}
              onSelectSegment={(seg) => {
                const nm = seg.names[0] ?? null;
                setHighlightName((cur) => (cur === nm ? null : nm));
              }}
            />
          </div>
        )}
      </div>

      {/* Bottom Split: Metrics + Changes + Actions */}
      <div className="refine-bottom">
        <div className="glass-card metrics-grid">
          {[
            ["Total available", before.meaningfulMinutes, after.meaningfulMinutes],
            ["Longest window", before.longestMinutes, after.longestMinutes],
            ["Planned sleep", before.sleepMinutes, after.sleepMinutes],
          ].map(([k, a, b]) => {
            const changed = improved && a !== b;
            return (
              <div className="metric-item" key={k as string}>
                <span className="eyebrow">{k as string}</span>
                <div className="metric-val">
                  {changed ? (
                    <>
                      <span className="muted-val">{formatCompact(a as number)}</span>
                      <span className="arrow" aria-label="becomes">→</span>
                      <span className="accent-text">{formatCompact(b as number)}</span>
                    </>
                  ) : (
                    formatCompact(a as number)
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="glass-card changes-card">
          {improved ? (
            <>
              <div className="card-head">
                <h2 className="eyebrow">Proposed shifts (click to highlight)</h2>
                {highlightName && (
                  <button className="link-muted" onClick={() => setHighlightName(null)}>Clear</button>
                )}
              </div>
              <div className="changes-list">
                {result.changes.map((c) => {
                  const active = highlightName === c.name;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`change-row ${active ? "active" : ""}`}
                      onClick={() => setHighlightName(active ? null : c.name)}
                    >
                      <div className="change-top">
                        <span className="change-name">{c.name}</span>
                        <span className="flex-tag">
                          {c.shiftMinutes > 0 ? "+" : "−"}{formatCompact(Math.abs(c.shiftMinutes))}
                        </span>
                      </div>
                      <div className="change-sub">
                        {formatRange(c.fromStart, c.fromEnd)} → {formatRange(c.toStart, c.toEnd)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="empty-inline">
              Mark one or more commitments as Flexible in Plan to let Asr explore consolidating your windows.
            </p>
          )}

          <div className="stage-actions" style={{ marginTop: "auto" }}>
            {improved ? (
              <>
                <button className="primary" onClick={() => onAccept(result.proposed)}>Accept routine</button>
                <button className="ghost" onClick={onClose}>Keep mine</button>
              </>
            ) : (
              <button className="ghost" onClick={onClose}>Back to Today</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
