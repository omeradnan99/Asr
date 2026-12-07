import { KIND_COLOR } from "../colors";
import type { Timeline } from "../engine/types";

const W = 960;
const H = 28;

export function TimeBar({ timeline, label }: { timeline: Timeline; label: string }) {
  const x = (m: number) => (m / 1440) * W;
  const rects: { key: string; x: number; w: number; kind: keyof typeof KIND_COLOR }[] = [];
  for (const s of timeline.segments) {
    if (s.end <= 1440) rects.push({ key: `${s.start}`, x: x(s.start), w: x(s.duration), kind: s.kind });
    else {
      rects.push({ key: `${s.start}a`, x: x(s.start), w: x(1440 - s.start), kind: s.kind });
      rects.push({ key: `${s.start}b`, x: 0, w: x(s.end - 1440), kind: s.kind });
    }
  }
  return (
    <svg className="timebar" viewBox={`0 0 ${W} ${H + 26}`} role="img" aria-label={label}>
      <defs>
        <pattern id="hatch-bar" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#302A21" />
          <rect width="2.4" height="6" fill="#F4EFE5" />
        </pattern>
        <filter id="glow-bar" filterUnits="userSpaceOnUse" x="-20" y="-20" width="1000" height="80">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {rects.map((r) => (
        <rect
          key={r.key}
          x={r.x + 0.8}
          y={0}
          width={Math.max(0, r.w - 1.6)}
          height={H}
          rx={2}
          fill={r.kind === "conflict" ? "url(#hatch-bar)" : KIND_COLOR[r.kind]}
          opacity={r.kind === "free" ? 0.96 : 0.82}
          filter={r.kind === "free" ? "url(#glow-bar)" : undefined}
        />
      ))}
      {[
        [0, "12 AM", "start"],
        [360, "6 AM", "middle"],
        [720, "12 PM", "middle"],
        [1080, "6 PM", "middle"],
        [1440, "12 AM", "end"],
      ].map(([m, t, a]) => (
        <text key={String(m)} x={x(m as number)} y={H + 20} fontSize="20" fill="#A49D90" textAnchor={a as "start" | "middle" | "end"} fontFamily="var(--sans)">
          {t}
        </text>
      ))}
    </svg>
  );
}
