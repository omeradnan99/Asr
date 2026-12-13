import { useNowMinutes } from "../hooks";
import { useMemo, useState } from "react";
import { compareDays } from "../engine/comparison";
import { ControlIcon } from "../components/ControlIcon";
import { TimeBar } from "../components/TimeBar";
import { buildTimeline } from "../engine/schedule";
import { refineSchedule } from "../engine/optimizer";
import { formatCompact, formatRange } from "../engine/time";
import type { Commitment } from "../engine/types";
import type { SkyAnchors } from "../sky";
import type { AppState } from "../store";

interface Props {
  live?: boolean;
  state: AppState;
  anchors: SkyAnchors;
  onAccept: (proposed: Commitment[]) => void;
  onClose: () => void;
  onPlan: () => void;
}

export function Refine({
  live,
  state,
  anchors,
  onAccept,
  onClose,
  onPlan,
}: Props) {
  const { commitments, settings } = state;
  const minute = Math.floor(useNowMinutes());
  const now = live ? minute : undefined;
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [replayCounts, setReplayCounts] = useState<Record<string, number>>({});

  const result = useMemo(
    () =>
      refineSchedule(commitments, {
        now,
        sleepTargetMinutes: settings.sleepTargetMinutes,
        minWindowMinutes: settings.minWindowMinutes,
      }),
    [commitments, settings.sleepTargetMinutes, settings.minWindowMinutes, now],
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
  const benefit = compareDays(before, after);
  const statusHeading = !commitments.length
    ? "Start with a plan"
    : result.status === "sleep_below_target"
      ? "Protect your sleep first"
      : result.status === "invalid"
        ? "Check your schedule"
        : now !== undefined
          ? "No longer break left today"
          : "Your day is already well arranged";
  const beforeCount = before.windows.filter((w) => w.meaningful).length;
  const afterCount = after.windows.filter((w) => w.meaningful).length;

  return (
    <div className="screen refine-layout">
      <div className="refine-intro">
        <button type="button" className="back-link" onClick={onClose}>
          ← Today
        </button>
        <h1 className="editorial-heading">
          {improved ? benefit.heading : statusHeading}
        </h1>
        {!improved && (
          <p className="editorial-sub" role="status">
            {commitments.length
              ? now !== undefined && result.status === "no_improvement"
                ? "There’s no better way to move the remaining flexible activities. Your plan hasn’t changed."
                : result.message
              : "Add your first commitment in Plan to compare arrangements."}
          </p>
        )}
      </div>
      {improved && (
        <div
          className="refine-gain"
          aria-live="polite"
          data-testid="text-benefit"
        >
          <div className="gain-number">{benefit.value}</div>
          <p className="gain-caption">{benefit.detail}</p>
          {benefit.ranges && <p className="gain-sub">{benefit.ranges}</p>}
        </div>
      )}

      <div className="ribbons-compare">
        <div className="ribbon-compare-item">
          <div className="ribbon-compare-head">
            <span className="compare-label">Current</span>
            <span className="compare-meta">
              {formatCompact(before.meaningfulMinutes)} · {beforeCount}{" "}
              {beforeCount === 1 ? "window" : "windows"}
            </span>
          </div>
          <TimeBar
            timeline={before}
            anchors={anchors}
            label={`Current. ${formatCompact(before.meaningfulMinutes)} available.`}
            highlightId={highlightId}
            onSelectSegment={(seg) => {
              const nm = seg.ids[0] ?? null;
              setHighlightId((cur) => (cur === nm ? null : nm));
            }}
          />
        </div>

        {improved && (
          <div className="ribbon-compare-item">
            <div className="ribbon-compare-head">
              <span className="compare-label accent">Proposed</span>
              <span className="compare-meta">
                {formatCompact(after.meaningfulMinutes)} · {afterCount}{" "}
                {afterCount === 1 ? "window" : "windows"}
              </span>
            </div>
            <TimeBar
              timeline={after}
              anchors={anchors}
              moves={result.changes}
              replayCounts={replayCounts}
              label={`Proposed. ${formatCompact(after.meaningfulMinutes)} available.`}
              highlightId={highlightId}
              onSelectSegment={(seg) => {
                const nm = seg.ids[0] ?? null;
                setHighlightId((cur) => (cur === nm ? null : nm));
              }}
            />
          </div>
        )}
      </div>

      {improved && result.changes.length > 0 && (
        <div className="shifts-editorial">
          <h2 className="panel-eyebrow">What changes</h2>
          {result.changes.map((c) => {
            const active = highlightId === c.id;
            return (
              <button
                key={c.id}
                data-testid={`button-replay-${c.id}`}
                aria-label={`Replay ${c.name}, ${formatRange(c.fromStart, c.fromEnd)} to ${formatRange(c.toStart, c.toEnd)}`}
                type="button"
                className={`shift-line ${active ? "is-selected" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  setHighlightId(active ? null : c.id);
                  setReplayCounts((prev) => ({
                    ...prev,
                    [c.id]: (prev[c.id] ?? 0) + 1,
                  }));
                }}
              >
                <ControlIcon name="replay" />
                <span className="shift-name">{c.name}</span>
                <span className="shift-range">
                  {formatRange(c.fromStart, c.fromEnd)} →{" "}
                  {formatRange(c.toStart, c.toEnd)}
                </span>
              </button>
            );
          })}
          <div className="sleep-total">
            <span>
              Sleep{" "}
              {before.sleepMinutes === after.sleepMinutes ? "unchanged" : ""}
            </span>
            <strong>
              {before.sleepMinutes !== after.sleepMinutes &&
                `${formatCompact(before.sleepMinutes)} → `}
              {formatCompact(after.sleepMinutes)}
            </strong>
          </div>
        </div>
      )}

      <div className="refine-actions">
        {improved ? (
          <>
            <button
              type="button"
              className="glass-primary"
              onClick={() => onAccept(result.proposed)}
            >
              Apply changes
            </button>
            <button type="button" className="glass-ghost" onClick={onClose}>
              Keep my day
            </button>
          </>
        ) : (
          <button type="button" className="glass-primary" onClick={onPlan}>
            Review plan
          </button>
        )}
      </div>
    </div>
  );
}
