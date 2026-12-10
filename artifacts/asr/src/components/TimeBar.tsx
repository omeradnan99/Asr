import { useId } from "react";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";
import { DEFAULT_ANCHORS, skyGradientStops, type SkyAnchors } from "../sky";

const W = 960;
const H = 48;
const TOP = 8;

export interface BarMove {
  name: string;
  fromStart: number;
  fromEnd: number;
  toStart: number;
  toEnd: number;
}

interface Props {
  timeline: Timeline;
  label: string;
  anchors?: SkyAnchors;
  highlightName?: string | null;
  /** Commitments that changed place. Each one slides from its old position to its new one. */
  moves?: BarMove[];
  /** Per-commitment replay counters; incrementing a name replays its slide animation. */
  replayCounts?: Record<string, number>;
  onSelectSegment?: (segment: Segment) => void;
}

const x = (m: number) => (m / 1440) * W;

/** Pieces of a start–end range on a midnight-to-midnight bar (ranges crossing midnight split in two). */
function pieces(start: number, end: number): [number, number][] {
  const s = ((start % 1440) + 1440) % 1440;
  const span = end > start ? end - start : end + 1440 - start;
  return s + span <= 1440
    ? [[s, s + span]]
    : [
        [s, 1440],
        [0, s + span - 1440],
      ];
}

/** Shortest signed distance, in minutes, from the new start back to the old start. */
function offsetMinutes(move: BarMove): number {
  let d = move.fromStart - move.toStart;
  if (d > 720) d -= 1440;
  if (d < -720) d += 1440;
  return d;
}

/** One day as a horizontal band of sky: commitments in the colour of their hours, open time as light. */
export function TimeBar({
  timeline,
  label,
  anchors = DEFAULT_ANCHORS,
  highlightName = null,
  moves = [],
  replayCounts,
  onSelectSegment,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const rects: { key: string; x: number; w: number; seg: Segment }[] = [];

  for (const s of timeline.segments) {
    pieces(s.start, s.end).forEach(([a, b], i) => {
      rects.push({ key: `${s.start}-${i}`, x: x(a), w: x(b - a), seg: s });
    });
  }

  return (
    <svg className="timebar" viewBox={`0 0 ${W} ${H + 46}`} role="group" aria-label={label}>
      <defs>
        <linearGradient id={`sky-bar-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={W} y2="0">
          {skyGradientStops(anchors, 48).map((s) => (
            <stop key={s.offset} offset={s.offset} stopColor={s.color} />
          ))}
        </linearGradient>
        <linearGradient id={`free-bar-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ecdcb8" />
        </linearGradient>
        <pattern id={`hatch-bar-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#161c38" />
          <rect width="2.4" height="6" fill="#f0c98a" fillOpacity="0.85" />
        </pattern>
        <filter id={`glow-bar-${uid}`} filterUnits="userSpaceOnUse" x="-20" y="-20" width="1000" height="140">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Recessed rail */}
      <rect x={0} y={TOP} width={W} height={H} rx={12} fill="#050812" fillOpacity="0.6" stroke="#dfe6f7" strokeOpacity="0.14" strokeWidth="1" />

      {/* Where each moved commitment used to sit */}
      {moves.flatMap((m) => {
        const isHighlighted = highlightName !== null && highlightName === m.name;
        const dim = highlightName !== null && !isHighlighted;
        return pieces(m.fromStart, m.fromEnd).map(([a, b], i) => (
          <rect
            key={`ghost-${m.name}-${i}`}
            className="timebar-ghost"
            x={x(a) + 2}
            y={TOP + 5}
            width={Math.max(0, x(b - a) - 4)}
            height={H - 10}
            rx={7}
            fill="none"
            stroke="#f1dfb8"
            strokeOpacity={isHighlighted ? 0.95 : dim ? 0.25 : 0.7}
            strokeWidth={isHighlighted ? 1.8 : 1.4}
            strokeDasharray="5 5"
          />
        ));
      })}

      {rects.map((r) => {
        const isFree = r.seg.kind === "free";
        const isHighlighted = highlightName !== null && r.seg.names.includes(highlightName);
        const dim = highlightName !== null && !isHighlighted;
        const interactive = Boolean(onSelectSegment);
        const move = moves.find((m) => r.seg.names.includes(m.name));
        const replayCount = move ? (replayCounts?.[move.name] ?? 0) : 0;
        const title = `${isFree ? KIND_LABEL.free : r.seg.names.join(" · ")} (${formatRange(r.seg.start, r.seg.end)}, ${formatDuration(r.seg.duration)})`;
        const lift = isFree || isHighlighted;
        return (
          <rect
            key={replayCount > 0 ? `${r.key}-replay-${replayCount}` : r.key}
            className={
              move
                ? replayCount > 0
                  ? "timebar-seg is-moving is-replaying"
                  : "timebar-seg is-moving"
                : "timebar-seg"
            }
            x={r.x + 2}
            y={lift ? TOP + 1 : TOP + 5}
            width={Math.max(0, r.w - 4)}
            height={lift ? H - 2 : H - 10}
            rx={7}
            fill={
              r.seg.kind === "conflict"
                ? `url(#hatch-bar-${uid})`
                : isFree
                  ? `url(#free-bar-${uid})`
                  : `url(#sky-bar-${uid})`
            }
            opacity={dim ? 0.28 : 1}
            stroke={isHighlighted ? "#ffffff" : "none"}
            strokeWidth={isHighlighted ? 2 : 0}
            filter={isFree ? `url(#glow-bar-${uid})` : undefined}
            style={{
              cursor: interactive ? "pointer" : "default",
              ...(move ? ({ "--slide-from": `${x(offsetMinutes(move)).toFixed(1)}px` } as React.CSSProperties) : null),
            }}
            onClick={() => onSelectSegment?.(r.seg)}
          >
            <title>{title}</title>
          </rect>
        );
      })}

      {[
        [0, "12 AM", "start"],
        [360, "6 AM", "middle"],
        [720, "12 PM", "middle"],
        [1080, "6 PM", "middle"],
        [1440, "12 AM", "end"],
      ].map(([m, t, a]) => (
        <text key={String(m)} x={x(m as number)} y={H + TOP + 32} fontSize="16" fill="#c3cee6" textAnchor={a as "start" | "middle" | "end"} fontFamily="var(--sans)">
          {t}
        </text>
      ))}
    </svg>
  );
}
