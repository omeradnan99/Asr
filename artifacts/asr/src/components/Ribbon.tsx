import { useMemo } from "react";
import { formatCompact, formatDuration, formatMarginTime, formatRange } from "../engine/time";
import type { Commitment, Segment, Timeline } from "../engine/types";
import { PRAYER_NAMES, skyGradientCss, type SkyAnchors } from "../sky";

interface Props {
  timeline: Timeline;
  commitments: Commitment[];
  anchors: SkyAnchors;
  expandedStart: number | null;
  onToggleExpand: (seg: Segment | null) => void;
  onEditCommitment: (c: Commitment) => void;
  onAddInGap: (seg: Segment) => void;
}

/**
 * The Ribbon of Time: the day from midnight to midnight as one vertical strip of sky.
 * "The sky speaks, the words whisper." Each row shows its start time in the left margin,
 * a name, and a right-aligned short duration. Tapping any row reveals its full detail in place.
 */
export function Ribbon({
  timeline,
  commitments,
  anchors,
  expandedStart,
  onToggleExpand,
  onEditCommitment,
  onAddInGap,
}: Props) {
  // Build chronological 0..1440 segments so the vertical ribbon reads naturally from 12 AM down to 12 AM.
  const ordered = useMemo(() => {
    const out: Segment[] = [];
    for (const s of timeline.segments) {
      if (s.end <= 1440) {
        out.push(s);
      } else {
        out.push({ ...s, end: 1440, duration: 1440 - s.start });
        if (s.end - 1440 > 0) {
          out.push({ ...s, start: 0, end: s.end - 1440, duration: s.end - 1440 });
        }
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }, [timeline.segments]);

  const firstPmIdx = useMemo(() => ordered.findIndex((s) => s.start >= 720), [ordered]);

  const findCommitmentFor = (seg: Segment): Commitment | undefined =>
    commitments.find((c) => seg.names.includes(c.name));

  return (
    <div className="ribbon-wrap" role="list" aria-label="24-hour ribbon of time">
      {ordered.map((seg, idx) => {
        const isFree = seg.kind === "free";
        const isConflict = seg.kind === "conflict";
        const commitment = !isFree ? findCommitmentFor(seg) : undefined;
        const isPrayer =
          !isFree &&
          !isConflict &&
          seg.names.length === 1 &&
          (PRAYER_NAMES as readonly string[]).includes(seg.names[0]);
        const isFlexible = !isFree && !isConflict && !isPrayer && Boolean(commitment?.flexible);
        const isExpanded = expandedStart === seg.start;
        const showMeridiem = idx === 0 || idx === firstPmIdx;

        // Proportional visual height with a comfortable accessible minimum (42px)
        const flexWeight = Math.max(24, seg.duration);
        const minHeight = Math.max(42, Math.min(112, Math.round(seg.duration * 0.38)));

        const ariaLabel = isFree
          ? `Open time, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
          : isConflict
            ? `Overlap: ${seg.names.join(" and ")}, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
            : `${seg.names.join(" and ")}${isFlexible ? ", flexible" : ""}, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`;

        return (
          <div
            key={`${seg.kind}-${seg.start}-${idx}`}
            className="ribbon-row"
            role="listitem"
            style={{ flexGrow: flexWeight, minHeight, "--i": idx } as React.CSSProperties}
          >
            <div className="ribbon-axis" aria-hidden="true">
              <span className="ribbon-mark">{formatMarginTime(seg.start, showMeridiem)}</span>
            </div>

            <div
              className={`ribbon-seg ${isFree ? "is-free" : "is-occupied"} ${isConflict ? "is-conflict" : ""} ${isPrayer ? "is-prayer" : ""} ${isFlexible ? "is-flexible" : ""} ${isExpanded ? "is-expanded" : ""}`}
            >
              <span
                className="ribbon-strip"
                aria-hidden="true"
                style={
                  !isFree && !isConflict && !isPrayer
                    ? { background: skyGradientCss(seg.start, seg.end, anchors) }
                    : undefined
                }
              />

              <button
                type="button"
                className="ribbon-main"
                aria-expanded={isExpanded}
                aria-label={ariaLabel}
                onClick={() => onToggleExpand(isExpanded ? null : seg)}
              >
                <span className="ribbon-line">
                  <span className="ribbon-title">
                    {!isFree && (isConflict ? seg.names.join(" · ") : seg.names[0])}
                    {isConflict && <span className="ribbon-conflict-badge">Overlap</span>}
                  </span>
                  {!isPrayer && (
                    <span className="ribbon-dur">{formatCompact(seg.duration)}</span>
                  )}
                </span>
              </button>

              {isExpanded && !isFree && (
                <div className="ribbon-detail">
                  <span className="ribbon-detail-text">
                    {formatRange(seg.start, seg.end)} · {formatDuration(seg.duration)}
                  </span>
                  {commitment && (
                    <button
                      type="button"
                      className="inline-action ribbon-detail-action"
                      onClick={() => {
                        onToggleExpand(null);
                        onEditCommitment(commitment);
                      }}
                    >
                      Edit
                    </button>
                  )}
                </div>
              )}
            </div>

            {isExpanded && isFree && (
              <div className="ribbon-gap-action">
                <button
                  type="button"
                  className="glass-btn-sm"
                  onClick={() => onAddInGap(seg)}
                >
                  + Add
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
