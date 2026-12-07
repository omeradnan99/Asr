import { useId } from "react";
import { KIND_COLOR } from "../colors";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";

const C = 200;
const R = 138;
const W = 24;

function point(minute: number, r: number): [number, number] {
  const t = (minute / 1440) * Math.PI * 2 - Math.PI / 2;
  return [C + r * Math.cos(t), C + r * Math.sin(t)];
}

function arc(a: number, b: number, r: number): string {
  const [x1, y1] = point(a, r);
  const [x2, y2] = point(b, r);
  const large = b - a > 720 ? 1 : 0;
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function segmentLabel(s: Segment): string {
  const range = formatRange(s.start, s.end);
  if (s.kind === "conflict") return `Overlap: ${s.names.join(" and ")}, ${range}, ${formatDuration(s.duration)}`;
  const names = s.kind === "free" ? "" : ` (${s.names.join(", ")})`;
  return `${KIND_LABEL[s.kind]}${names}, ${range}, ${formatDuration(s.duration)}`;
}

interface Props {
  timeline: Timeline;
  selected: number | null;
  onSelect: (index: number | null) => void;
  now: number;
  children: React.ReactNode;
}

export function Radial({ timeline, selected, onSelect, now, children }: Props) {
  const uid = useId().replace(/:/g, "");
  const signature = timeline.segments.map((s) => `${s.kind}${s.start}${s.end}`).join("");
  const [nx, ny] = point(now, R + W / 2 + 14);
  const [tx1, ty1] = point(now, R + W / 2 + 4);
  const labels: [number, string, "start" | "middle" | "end"][] = [
    [0, "12 AM", "middle"],
    [360, "6 AM", "start"],
    [720, "12 PM", "middle"],
    [1080, "6 PM", "end"],
  ];

  return (
    <div className="diagram">
      <svg viewBox="0 0 400 400" role="group" aria-label="24-hour day diagram. Select a segment for details.">
        <defs>
          <radialGradient id={`glass${uid}`} cx="72%" cy="22%" r="85%">
            <stop offset="0" stopColor="#E8D2A5" stopOpacity="0.16" />
            <stop offset="0.45" stopColor="#302A21" stopOpacity="0.30" />
            <stop offset="1" stopColor="#111210" stopOpacity="0.0" />
          </radialGradient>
          <linearGradient id={`rim${uid}`} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F4EFE5" stopOpacity="0.7" />
            <stop offset="0.35" stopColor="#E8D2A5" stopOpacity="0.12" />
            <stop offset="1" stopColor="#F4EFE5" stopOpacity="0.02" />
          </linearGradient>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#302A21" />
            <rect width="2.4" height="6" fill="#F4EFE5" />
          </pattern>
          <filter id={`glow${uid}`} filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* suspended glass disc */}
        <circle cx={C} cy={C} r={R - W / 2 - 6} fill={`url(#glass${uid})`} />
        <circle cx={C} cy={C} r={R - W / 2 - 6} fill="none" stroke={`url(#rim${uid})`} strokeWidth="1" />
        <circle cx={C} cy={C} r={R + W / 2 + 6} fill="none" stroke={`url(#rim${uid})`} strokeWidth="0.8" opacity="0.6" />

        {labels.map(([m, text, anchor]) => {
          const [lx, ly] = point(m, R + W / 2 + 34);
          const [ax, ay] = point(m, R + W / 2 + 6);
          const [bx, by] = point(m, R + W / 2 + 13);
          return (
            <g key={m}>
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#A49D90" strokeOpacity="0.55" strokeWidth="1" />
              <text x={lx} y={ly + 4} textAnchor={anchor} fontSize="11" fill="#A49D90" fontFamily="var(--sans)">
                {text}
              </text>
            </g>
          );
        })}

        <g key={signature}>
          {timeline.segments.map((s, i) => {
            const isFree = s.kind === "free";
            const active = selected === i;
            const dim = selected !== null && !active;
            const inset = Math.min(2, s.duration * 0.12);
            const full = s.duration >= 1438;
            const d = full ? `${arc(0, 720, R)}${arc(720, 1440, R).replace("M", "L")}` : arc(s.start + inset, s.end - inset, R);
            return (
              <g
                key={`${s.kind}-${s.start}-${s.end}`}
                className="seg-group seg-enter"
                tabIndex={0}
                role="button"
                aria-pressed={active}
                aria-label={segmentLabel(s)}
                onClick={() => onSelect(active ? null : i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(active ? null : i);
                  }
                  if (e.key === "Escape") onSelect(null);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={W + 20} />
                <path
                  className="seg"
                  d={d}
                  fill="none"
                  stroke={KIND_COLOR[s.kind]}
                  strokeWidth={active ? W + 8 : W}
                  strokeOpacity={dim ? 0.4 : isFree ? 0.96 : 0.82}
                  filter={isFree ? `url(#glow${uid})` : undefined}
                />
                <path className="seg-focus" d={d} strokeWidth={W + 12} />
              </g>
            );
          })}
        </g>

        {/* current time */}
        <line x1={tx1} y1={ty1} x2={nx} y2={ny} stroke="#F4EFE5" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx={nx} cy={ny} r="3" fill="#F4EFE5">
          <title>Now</title>
        </circle>
      </svg>
      <div className="center">{children}</div>
    </div>
  );
}
