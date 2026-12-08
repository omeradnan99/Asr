import { useId } from "react";
import { KIND_COLOR } from "../colors";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";

const W = 960;
const H = 30;

interface Props {
  timeline: Timeline;
  label: string;
  highlightName?: string | null;
  onSelectSegment?: (segment: Segment) => void;
}

export function TimeBar({ timeline, label, highlightName = null, onSelectSegment }: Props) {
  const uid = useId().replace(/:/g, "");
  const x = (m: number) => (m / 1440) * W;
  const rects: { key: string; x: number; w: number; seg: Segment }[] = [];

  for (const s of timeline.segments) {
    if (s.end <= 1440) {
      rects.push({ key: `${s.start}`, x: x(s.start), w: x(s.duration), seg: s });
    } else {
      rects.push({ key: `${s.start}a`, x: x(s.start), w: x(1440 - s.start), seg: s });
      rects.push({ key: `${s.start}b`, x: 0, w: x(s.end - 1440), seg: s });
    }
  }

  return (
    <svg className="timebar" viewBox={`0 0 ${W} ${H + 26}`} role="group" aria-label={label}>
      <defs>
        <linearGradient id={`free-bar-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E7EAF2" />
          <stop offset="1" stopColor="#C8B79A" />
        </linearGradient>
        <pattern id={`hatch-bar-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#11182B" />
          <rect width="2" height="6" fill="#C8B79A" fillOpacity="0.7" />
        </pattern>
        <filter id={`glow-bar-${uid}`} filterUnits="userSpaceOnUse" x="-20" y="-20" width="1000" height="80">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {/* Smoked glass rail */}
      <rect x={0} y={2} width={W} height={H - 4} rx={8} fill="#0A1020" fillOpacity="0.7" stroke="#B8C6E3" strokeOpacity="0.12" strokeWidth="1" />
      {rects.map((r) => {
        const isFree = r.seg.kind === "free";
        const isHighlighted = highlightName !== null && r.seg.names.includes(highlightName);
        const dim = highlightName !== null && !isHighlighted;
        const interactive = Boolean(onSelectSegment);
        const title = `${isFree ? KIND_LABEL.free : r.seg.names.join(" · ")} (${formatRange(r.seg.start, r.seg.end)}, ${formatDuration(r.seg.duration)})`;
        return (
          <rect
            key={r.key}
            x={r.x + 1.5}
            y={isHighlighted ? 0 : 4}
            width={Math.max(0, r.w - 3)}
            height={isHighlighted ? H : H - 8}
            rx={5}
            fill={
              r.seg.kind === "conflict"
                ? `url(#hatch-bar-${uid})`
                : isFree
                  ? `url(#free-bar-${uid})`
                  : KIND_COLOR[r.seg.kind]
            }
            opacity={dim ? 0.25 : isFree || isHighlighted ? 0.96 : 0.68}
            stroke={isHighlighted ? "#E7EAF2" : "none"}
            strokeWidth={isHighlighted ? 1.6 : 0}
            filter={isFree || isHighlighted ? `url(#glow-bar-${uid})` : undefined}
            style={{ cursor: interactive ? "pointer" : "default", transition: "opacity 180ms ease, height 180ms ease, y 180ms ease" }}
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
        <text key={String(m)} x={x(m as number)} y={H + 20} fontSize="16" fill="#B8C6E3" fillOpacity="0.55" textAnchor={a as "start" | "middle" | "end"} fontFamily="var(--sans)">
          {t}
        </text>
      ))}
    </svg>
  );
}
