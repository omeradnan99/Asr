import { useMemo } from "react";
import { isPrayerActivity } from "../engine/activities";
import {
  formatCompact,
  formatDuration,
  formatMarginTime,
  formatRange,
  formatTime,
  spanMinutes,
} from "../engine/time";
import type { Commitment, Segment, Timeline } from "../engine/types";
import { PRAYER_NAMES, skyGradientCss, type SkyAnchors } from "../sky";

interface Props {
  timeline: Timeline;
  commitments: Commitment[];
  anchors: SkyAnchors;
  expandedKey: string | null;
  onToggleExpand: (key: string | null) => void;
  onEditCommitment: (c: Commitment) => void;
  onAddInGap: (seg: Segment) => void;
}

function revealAction(node: HTMLDivElement | null) {
  node?.scrollIntoView({ block: "nearest" });
}

const rowKey = (seg: Segment) =>
  `${seg.kind}-${seg.start}-${seg.ids.join(",")}`;

/**
 * The Ribbon of Time: the day from midnight to midnight as one vertical strip of sky.
 * "The sky speaks, the words whisper." Each row shows its start time in the left margin,
 * a name, and a right-aligned short duration. Tapping any row reveals its full detail in place.
 */
export function Ribbon({
  timeline,
  commitments,
  anchors,
  expandedKey,
  onToggleExpand,
  onEditCommitment,
  onAddInGap,
}: Props) {
  // Build chronological 0..1440 segments, merging in 0-minute prayer time markers so they remain visible and editable.
  const ordered = useMemo(() => {
    const out: Segment[] = [];
    for (const s of timeline.segments) {
      if (s.end <= 1440) {
        out.push(s);
      } else {
        out.push({ ...s, end: 1440, duration: 1440 - s.start });
        if (s.end - 1440 > 0) {
          out.push({
            ...s,
            start: 0,
            end: s.end - 1440,
            duration: s.end - 1440,
          });
        }
      }
    }
    for (const c of commitments) {
      if (isPrayerActivity(c.name) && spanMinutes(c.start, c.end) === 0) {
        out.push({
          kind: "masjid",
          start: c.start,
          end: c.start,
          duration: 0,
          ids: [c.id],
          names: [c.name],
          categories: ["masjid"],
        });
      }
    }
    return out.sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      // Put 0-minute prayer markers before segments starting at the exact same minute
      if (a.duration === 0 && b.duration > 0) return -1;
      if (b.duration === 0 && a.duration > 0) return 1;
      return 0;
    });
  }, [timeline.segments, commitments]);

  const firstPmIdx = useMemo(
    () => ordered.findIndex((s) => s.start >= 720),
    [ordered],
  );

  return (
    <div
      className="ribbon-wrap"
      role="list"
      aria-label="24-hour ribbon of time"
    >
      {ordered.map((seg, idx) => {
        const key = rowKey(seg);
        const isFree = seg.kind === "free";
        const isConflict = seg.kind === "conflict";
        const owners = commitments.filter((c) => seg.ids.includes(c.id));
        const commitment = owners[0];
        const isPrayer =
          !isFree &&
          !isConflict &&
          seg.names.length === 1 &&
          (PRAYER_NAMES as readonly string[]).includes(seg.names[0]);
        const isFlexible =
          !isFree && !isConflict && !isPrayer && Boolean(commitment?.flexible);
        const isExpanded = expandedKey === key;
        const showMeridiem = idx === 0 || idx === firstPmIdx;
        const isZeroPrayer = isPrayer && seg.duration === 0;

        // Proportional visual height with a comfortable accessible minimum (44px)
        const flexWeight = Math.max(24, seg.duration);
        const minHeight = Math.max(
          44,
          Math.min(112, Math.round(seg.duration * 0.38)),
        );

        const ariaLabel = isFree
          ? `Open time, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
          : isZeroPrayer
            ? `${seg.names[0]}, ${formatTime(seg.start)}, no duration set`
            : isConflict
              ? `Overlap: ${seg.names.join(" and ")}, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`
              : `${seg.names.join(" and ")}${isFlexible ? ", flexible" : ""}, ${formatRange(seg.start, seg.end)}, ${formatDuration(seg.duration)}`;

        return (
          <div
            key={`${key}-${idx}`}
            className="ribbon-row"
            role="listitem"
            style={{ flexGrow: flexWeight, minHeight }}
          >
            <div className="ribbon-axis" aria-hidden="true">
              <span className="ribbon-mark">
                {formatMarginTime(seg.start, showMeridiem)}
              </span>
            </div>

            <div
              className={`ribbon-seg ${isFree ? "is-free" : "is-occupied"} ${isConflict ? "is-conflict" : ""} ${isPrayer ? "is-prayer" : ""} ${isFlexible ? "is-flexible" : ""} ${isExpanded ? "is-expanded" : ""}`}
            >
              <span
                className="ribbon-strip"
                aria-hidden="true"
                style={
                  !isFree && !isConflict && !isPrayer
                    ? {
                        background: skyGradientCss(seg.start, seg.end, anchors),
                      }
                    : undefined
                }
              />

              <button
                type="button"
                className="ribbon-main"
                data-testid={`button-ribbon-${key}`}
                aria-expanded={isExpanded}
                aria-label={ariaLabel}
                onClick={() => onToggleExpand(isExpanded ? null : key)}
              >
                <span className="ribbon-line">
                  <span className="ribbon-title">
                    {isFree && (
                      <span aria-hidden="true" className="gap-plus">
                        +
                      </span>
                    )}
                    {!isFree &&
                      (isConflict ? seg.names.join(" · ") : seg.names[0])}
                    {isConflict && (
                      <span className="ribbon-conflict-badge">Overlap</span>
                    )}
                  </span>
                  {seg.duration > 0 && (
                    <span className="ribbon-dur">
                      {formatCompact(seg.duration)}
                    </span>
                  )}
                </span>
              </button>

              {isExpanded && !isFree && (
                <div className="ribbon-detail" ref={revealAction}>
                  <span className="ribbon-detail-text">
                    {isZeroPrayer
                      ? `${formatTime(seg.start)} · 0 minutes`
                      : `${formatRange(seg.start, seg.end)} · ${formatDuration(seg.duration)}`}
                  </span>
                  {owners.map((owner) => (
                    <button
                      key={owner.id}
                      type="button"
                      data-testid={`edit-${owner.id}`}
                      className="inline-action ribbon-detail-action"
                      onClick={() => onEditCommitment(owner)}
                    >
                      {isConflict
                        ? `Edit ${owner.name} · ${formatRange(owner.start, owner.end)}`
                        : isZeroPrayer
                          ? "Set time"
                          : "Edit"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isExpanded && isFree && (
              <div className="ribbon-gap-action" ref={revealAction}>
                <span>{formatRange(seg.start, seg.end)}</span>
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
