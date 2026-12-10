import { useMemo, useState } from "react";
import { TimeBar } from "../components/TimeBar";
import { buildTimeline } from "../engine/schedule";
import { refineSchedule } from "../engine/optimizer";
import { formatCompact, formatRange } from "../engine/time";
import type { Commitment } from "../engine/types";
import type { SkyAnchors } from "../sky";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  anchors: SkyAnchors;
  onAccept: (proposed: Commitment[]) => void;
  onClose: () => void;
}

export function Refine({ state, anchors, onAccept, onClose }: Props) {
  const { commitments, settings } = state;
  const [highlightName, setHighlightName] = useState<string | null>(null);
  const [replayCounts, setReplayCounts] = useState<Record<string, number>>({});

  const result = useMemo(
    () =>
      refineSchedule(commitments, {
        sleepTargetMinutes: settings.sleepTargetMinutes,
        minWindowMinutes: settings.minWindowMinutes,
      }),
    [commitments, settings.sleepTargetMinutes, settings.minWindowMinutes],
  );

  const before = useMemo(
    () => buildTimeline(result.original, settings.minWindowMinutes),
    [result, settings.minWindowMinutes],
  );
  const after = useMemo(
    () => buildTimeline(result.proposed, settings.minWindowMinutes),
    [result, settings.minWindowMinutes],
  );

  const improved = result.status === "improved";
  const longestGain = after.longestMinutes - before.longestMinutes;
  const beforeCount = before.windows.filter((w) => w.meaningful).length;
  const afterCount = after.windows.filter((w) => w.meaningful).length;

  return (
    <div className="screen refine-layout">
      <div className="refine-intro">
        <button type="button" className="back-link" onClick={onClose}>← Today</button>
        <h1 className="editorial-heading">The same day. A little more space.</h1>
        {!improved && <p className="editorial-sub" role="status">{result.message}</p>}
      </div>

      {improved && (
        <div className="refine-gain" aria-live="polite">
          {longestGain > 0 ? (
            <>
              <div className="gain-number">+{formatCompact(longestGain)}</div>
              <p className="gain-caption">In your longest uninterrupted window.</p>
            </>
          ) : beforeCount > afterCount ? (
            <>
              <div className="gain-number">{beforeCount} → {afterCount}</div>
              <p className="gain-caption">Windows consolidated into calmer stretches.</p>
            </>
          ) : (
            <>
              <div className="gain-number">{formatCompact(after.longestMinutes)}</div>
              <p className="gain-caption">Your longest uninterrupted window.</p>
            </>
          )}
          <p className="gain-sub">Same sleep. Same responsibilities.</p>
        </div>
      )}

      <div className="ribbons-compare">
        <div className="ribbon-compare-item">
          <div className="ribbon-compare-head">
            <span className="compare-label">Your original day</span>
            <span className="compare-meta">
              {formatCompact(before.meaningfulMinutes)} · {beforeCount} {beforeCount === 1 ? "window" : "windows"}
            </span>
          </div>
          <TimeBar
            timeline={before}
            anchors={anchors}
            label={`Your original day. ${formatCompact(before.meaningfulMinutes)} available.`}
            highlightName={highlightName}
            onSelectSegment={(seg) => {
              const nm = seg.names[0] ?? null;
              setHighlightName((cur) => (cur === nm ? null : nm));
            }}
          />
        </div>

        {improved && (
          <div className="ribbon-compare-item">
            <div className="ribbon-compare-head">
              <span className="compare-label accent">Proposed rhythm</span>
              <span className="compare-meta">
                {formatCompact(after.meaningfulMinutes)} · {afterCount} {afterCount === 1 ? "window" : "windows"}
              </span>
            </div>
            <TimeBar
              timeline={after}
              anchors={anchors}
              moves={result.changes}
              replayCounts={replayCounts}
              label={`Proposed rhythm. ${formatCompact(after.meaningfulMinutes)} available.`}
              highlightName={highlightName}
              onSelectSegment={(seg) => {
                const nm = seg.names[0] ?? null;
                setHighlightName((cur) => (cur === nm ? null : nm));
              }}
            />
          </div>
        )}
      </div>

      {improved && result.changes.length > 0 && (
        <div className="shifts-editorial">
          {result.changes.map((c) => {
            const active = highlightName === c.name;
            return (
              <button
                key={c.id}
                type="button"
                className={`shift-line ${active ? "is-selected" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  setHighlightName(active ? null : c.name);
                  setReplayCounts((prev) => ({
                    ...prev,
                    [c.name]: (prev[c.name] ?? 0) + 1,
                  }));
                }}
              >
                <span className="shift-name">{c.name}</span>
                <span className="shift-range">
                  {formatRange(c.fromStart, c.fromEnd)} → {formatRange(c.toStart, c.toEnd)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="refine-actions">
        {improved ? (
          <>
            <button type="button" className="glass-primary" onClick={() => onAccept(result.proposed)}>
              Use this rhythm
            </button>
            <button type="button" className="glass-ghost" onClick={onClose}>
              Keep my original day
            </button>
          </>
        ) : (
          <button type="button" className="glass-ghost" onClick={onClose}>
            Keep my original day
          </button>
        )}
      </div>
    </div>
  );
}
