import { useId, useState } from "react";
import { KIND_COLOR } from "../colors";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";

const C = 200;
const R = 140;
const W = 22;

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
  now?: number;
  children: React.ReactNode;
}

export function Radial({ timeline, selected, onSelect, now, children }: Props) {
  const uid = useId().replace(/:/g, "");
  const [hovered, setHovered] = useState<number | null>(null);
  const hasNow = typeof now === "number";
  const [nx, ny] = hasNow ? point(now, R + W / 2 + 11) : [0, 0];
  const [tx1, ty1] = hasNow ? point(now, R + W / 2 + 3) : [0, 0];

  const labels: [number, string, "start" | "middle" | "end"][] = [
    [0, "12 AM", "middle"],
    [360, "6 AM", "start"],
    [720, "12 PM", "middle"],
    [1080, "6 PM", "end"],
  ];

  return (
    <div className="timepiece">
      <svg viewBox="0 0 400 400" role="group" aria-label="24-hour celestial timepiece. Select a segment for details.">
        <defs>
          {/* Smoked optical glass inner lens */}
          <radialGradient id={`lens${uid}`} cx="68%" cy="20%" r="88%">
            <stop offset="0" stopColor="#6C86B7" stopOpacity="0.18" />
            <stop offset="0.38" stopColor="#11182B" stopOpacity="0.62" />
            <stop offset="0.82" stopColor="#0A1020" stopOpacity="0.86" />
            <stop offset="1" stopColor="#060912" stopOpacity="0.95" />
          </radialGradient>

          {/* Sculptural moonlit specular rim */}
          <linearGradient id={`outerRim${uid}`} x1="0.85" y1="0" x2="0.15" y2="1">
            <stop offset="0" stopColor="#B8C6E3" stopOpacity="0.58" />
            <stop offset="0.35" stopColor="#6C86B7" stopOpacity="0.28" />
            <stop offset="0.7" stopColor="#355B67" stopOpacity="0.12" />
            <stop offset="1" stopColor="#C8B79A" stopOpacity="0.22" />
          </linearGradient>

          <linearGradient id={`innerRim${uid}`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#E7EAF2" stopOpacity="0.32" />
            <stop offset="0.5" stopColor="#6C86B7" stopOpacity="0.10" />
            <stop offset="1" stopColor="#C8B79A" stopOpacity="0.18" />
          </linearGradient>

          {/* Champagne-silver luminous gradient for personal time */}
          <linearGradient id={`moonlight${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F2F4F8" />
            <stop offset="0.55" stopColor="#E7DFD1" />
            <stop offset="1" stopColor="#C8B79A" />
          </linearGradient>

          <pattern id={`hatch${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#11182B" />
            <rect width="2" height="6" fill="#C8B79A" fillOpacity="0.7" />
          </pattern>

          {/* Crisp optical bloom for available space */}
          <filter id={`halo${uid}`} filterUnits="userSpaceOnUse" x="-20" y="-20" width="440" height="440">
            <feGaussianBlur stdDeviation="3.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle ambient moonlit halo behind the smoked glass ring */}
        <circle cx={C} cy={C} r={R + 18} fill="none" stroke="#6C86B7" strokeOpacity="0.08" strokeWidth="26" filter={`url(#halo${uid})`} />

        {/* Smoked glass recessed track */}
        <circle cx={C} cy={C} r={R} fill="none" stroke="#0A1020" strokeOpacity="0.72" strokeWidth={W + 8} />

        {/* Inner optical glass lens */}
        <circle cx={C} cy={C} r={R - W / 2 - 5} fill={`url(#lens${uid})`} />
        <circle cx={C} cy={C} r={R - W / 2 - 5} fill="none" stroke={`url(#innerRim${uid})`} strokeWidth="1" />
        <circle cx={C} cy={C} r={R + W / 2 + 5} fill="none" stroke={`url(#outerRim${uid})`} strokeWidth="1.2" />

        {/* Crisp hourly ticks & cardinal clock markings */}
        {Array.from({ length: 24 }, (_, h) => {
          if (h % 6 === 0) return null;
          const [ax, ay] = point(h * 60, R + W / 2 + 6);
          const [bx, by] = point(h * 60, R + W / 2 + 9.5);
          return (
            <line
              key={h}
              x1={ax}
              y1={ay}
              x2={bx}
              y2={by}
              stroke="#B8C6E3"
              strokeOpacity="0.2"
              strokeWidth="0.9"
            />
          );
        })}
        {labels.map(([m, text, anchor]) => {
          const [lx, ly] = point(m, R + W / 2 + 27);
          const [ax, ay] = point(m, R + W / 2 + 6);
          const [bx, by] = point(m, R + W / 2 + 12);
          return (
            <g key={m}>
              <line x1={ax} y1={ay} x2={bx} y2={by} stroke="#B8C6E3" strokeOpacity="0.45" strokeWidth="1.1" />
              <text x={lx} y={ly + 4} textAnchor={anchor} fontSize="10.5" fill="#B8C6E3" fillOpacity="0.58" fontFamily="var(--sans)">
                {text}
              </text>
            </g>
          );
        })}

        {/* Schedule segments */}
        <g>
          {timeline.segments.map((s, i) => {
            const isFree = s.kind === "free";
            const active = selected === i;
            const isHovered = hovered === i;
            const dim = selected !== null && !active && !isHovered;
            const inset = Math.min(1.8, s.duration * 0.1);
            const full = s.duration >= 1438;
            const d = full
              ? `${arc(0, 720, R)}${arc(720, 1440, R).replace("M", "L")}`
              : arc(s.start + inset, s.end - inset, R);

            const stroke =
              s.kind === "conflict"
                ? `url(#hatch${uid})`
                : isFree
                  ? `url(#moonlight${uid})`
                  : KIND_COLOR[s.kind];

            return (
              <g
                key={`${s.kind}-${s.start}-${s.end}-${i}`}
                className="seg-group"
                tabIndex={0}
                role="button"
                aria-pressed={active}
                aria-label={segmentLabel(s)}
                onClick={() => onSelect(active ? null : i)}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered((cur) => (cur === i ? null : cur))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(active ? null : i);
                  }
                  if (e.key === "Escape") onSelect(null);
                }}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth={W + 24} />
                <path
                  className="seg"
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeLinecap="butt"
                  strokeWidth={active ? W + 6 : isHovered ? W + 3 : isFree ? W + 1 : W - 2}
                  strokeOpacity={dim ? 0.24 : isFree ? 0.98 : active || isHovered ? 0.92 : 0.62}
                  filter={isFree || active ? `url(#halo${uid})` : undefined}
                />
                <path className="seg-focus" d={d} strokeLinecap="butt" strokeWidth={W + 10} />
              </g>
            );
          })}
        </g>

        {/* Subtle current-time needle */}
        {hasNow && (
          <>
            <line x1={tx1} y1={ty1} x2={nx} y2={ny} stroke="#E7EAF2" strokeOpacity="0.88" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx={nx} cy={ny} r="2.8" fill="#E7EAF2">
              <title>Now</title>
            </circle>
          </>
        )}
      </svg>
      <div className="timepiece-center">{children}</div>
    </div>
  );
}
