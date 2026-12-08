import { useMemo } from "react";
import { formatDuration, formatRange } from "../engine/time";
import type { Commitment, Segment, Timeline } from "../engine/types";
import { PRAYER_NAMES, skyGradientCss, type SkyAnchors } from "../sky";

interface Props {
  timeline: Timeline;
  commitments: Commitment[];
  anchors: SkyAnchors;
  selectedGapStart: number | null;
  onEditCommitment: (c: Commitment) => void;
  onSelectGap: (seg: Segment | null) => void;
  onAddInGap: (seg: Segment) => void;
}

const MARKERS = [
  { minute: 0, label: "12 AM" },
  { minute: 360, label: "6 AM" },
  { minute: 720, label: "12 PM" },
  { minute: 1080, label: "6 PM" },
];

/**
 * The Ribbon of Time: the day from midnight to midnight as one vertical strip of sky.
 * Each commitment carries the colour of its hours, prayers are thin bright marks and
 * open time is light. Proportional heights with accessible minimum tap targets.
 */
export function Ribbon({
  timeline,
  commitments,
  anchors,
  selectedGapStart,
  onEditCommitment,
  onSelectGap,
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

  const findCommitmentFor = (seg: Segment): Commitment | undefined =>
    commitments.find((c) => seg.names.includes(c.name));

  return (
    <div className="ribbon-wrap" role="list" aria-label="24-hour ribbon of time">
      {ordered.map((seg, idx) => {
        const isFree = seg.kind === "free";
        const isConflict = seg.kind === "conflict";
        const commitment = !isFree ? findCommitmentFor(seg) : undefined;
        const gapActive = isFree && selectedGapStart === seg.start;
        const isPrayer =
          !isFree && !isConflict && seg.names.length === 1 && (PRAYER_NAMES as readonly string[]).includes(seg.names[0]);
        const marker = MARKERS.find((m) => m.minute >= seg.start && m.minute < seg.end);

        // Proportional visual height with a comfortable accessible minimum (42px)
        const flexWeight = Math.max(24, seg.duration);
        const minHeight = Math.max(42, Math.min(118, Math.round(seg.duration * 0.42)));

        return (
          <div
            key={`${seg.kind}-${seg.start}-${idx}`}
            className="ribbon-row"
            role="listitem"
            style={{ flexGrow: flexWeight, minHeight, "--i": idx } as React.CSSProperties}
          >
            <div className="ribbon-axis" aria-hidden="true">
              {marker ? <span className="ribbon-mark">{marker.label}</span> : null}
            </div>

            <button
              type="button"
              className={`ribbon-seg ${isFree ? "is-free" : "is-occupied"} ${isConflict ? "is-conflict" : ""} ${isPrayer ? "is-prayer" : ""} ${gapActive ? "is-selected" : ""}`}
              onClick={() => {
                if (isFree) {
                  onSelectGap(gapActive ? null : seg);
                } else if (commitment) {
                  onSelectGap(null);
                  onEditCommitment(commitment);
                }
              }}
              aria-label={
                isFree
                  ? `Available space, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
                  : `${seg.names.join(" and ")}, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
              }
            >
              <span
                className="ribbon-strip"
                style={
                  !isFree && !isConflict && !isPrayer
                    ? { background: skyGradientCss(seg.start, seg.end, anchors) }
                    : undefined
                }
              />

              <span className="ribbon-info">
                <span className="ribbon-title">
                  {isFree ? "Available space" : isConflict ? seg.names.join(" · ") : seg.names[0]}
                  {commitment?.flexible ? <span className="ribbon-flex">Flexible</span> : null}
                  {isConflict ? <span className="ribbon-conflict-badge">Overlap</span> : null}
                </span>
                <span className="ribbon-time">
                  {formatRange(seg.start, seg.end)} · {formatDuration(seg.duration)}
                </span>
              </span>
            </button>

            {gapActive && (
              <div className="ribbon-gap-action">
                <button
                  type="button"
                  className="glass-btn-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddInGap(seg);
                  }}
                >
                  + Add here
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
