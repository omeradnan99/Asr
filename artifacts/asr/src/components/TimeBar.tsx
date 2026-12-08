import { useId } from "react";
import { KIND_COLOR } from "../colors";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";

const W = 960;
const H = 34;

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
    <svg className="timebar" viewBox={`0 0 ${W} ${H + 28}`} role="group" aria-label={label}>
      <defs>
        <pattern id={`hatch-bar-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#302A21" />
          <rect width="2.4" height="6" fill="#F4EFE5" />
        </pattern>
        <filter id={`glow-bar-${uid}`} filterUnits="userSpaceOnUse" x="-20" y="-20" width="1000" height="80">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {rects.map((r) => {
        const isHighlighted = highlightName !== null && r.seg.names.includes(highlightName);
        const dim = highlightName !== null && !isHighlighted;
        const interactive = Boolean(onSelectSegment);
        const title = `${r.seg.kind === "free" ? KIND_LABEL.free : r.seg.names.join(" · ")} (${formatRange(r.seg.start, r.seg.end)}, ${formatDuration(r.seg.duration)})`;
        return (
          <rect
            key={r.key}
            x={r.x + 1}
            y={isHighlighted ? 0 : 3}
            width={Math.max(0, r.w - 2)}
            height={isHighlighted ? H : H - 6}
            rx={4}
            fill={r.seg.kind === "conflict" ? `url(#hatch-bar-${uid})` : KIND_COLOR[r.seg.kind]}
            opacity={dim ? 0.3 : r.seg.kind === "free" || isHighlighted ? 0.98 : 0.84}
            stroke={isHighlighted ? "#F4EFE5" : "none"}
            strokeWidth={isHighlighted ? 2 : 0}
            filter={r.seg.kind === "free" || isHighlighted ? `url(#glow-bar-${uid})` : undefined}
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
        <text key={String(m)} x={x(m as number)} y={H + 22} fontSize="18" fill="#A49D90" textAnchor={a as "start" | "middle" | "end"} fontFamily="var(--sans)">
          {t}
        </text>
      ))}
    </svg>
  );
}
