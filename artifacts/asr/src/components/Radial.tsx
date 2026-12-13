import { useId, useState } from "react";
import { KIND_LABEL } from "../engine/schedule";
import { formatDuration, formatRange } from "../engine/time";
import type { Segment, Timeline } from "../engine/types";
import { DEFAULT_ANCHORS, skyColorAt, type SkyAnchors } from "../sky";

const C = 200;
const R = 144;
const W = 32;
const SLICE = 10;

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
  if (s.kind === "conflict")
    return `Overlap: ${s.names.join(" and ")}, ${range}, ${formatDuration(s.duration)}`;
  const label = s.kind === "free" ? KIND_LABEL.free : s.names.join(", ");
  return `${label}, ${range}, ${formatDuration(s.duration)}`;
}

export interface PrayerMark {
  name: string;
  minute: number;
}

interface Props {
  timeline: Timeline;
  selected: number | null;
  onSelect: (index: number | null) => void;
  now?: number;
  anchors?: SkyAnchors;
  prayerMarks?: PrayerMark[];
  children: React.ReactNode;
}

const HOUR_LABELS: [number, string][] = [
  [0, "12 AM"],
  [720, "12 PM"],
];

/** The day as a ring of sky: commitments are painted in the colour of their hour, free time is light. */
export function Radial({
  timeline,
  selected,
  onSelect,
  now,
  anchors = DEFAULT_ANCHORS,
  prayerMarks = [],
  children,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const [hovered, setHovered] = useState<number | null>(null);
  const hasNow = typeof now === "number";
  const inner = R - W / 2;
  const outer = R + W / 2;
  const [hx1, hy1] = hasNow ? point(now, inner - 9) : [0, 0];
  const [hx2, hy2] = hasNow ? point(now, outer + 9) : [0, 0];

  return (
    <div className="timepiece">
      <svg
        viewBox="-24 -14 448 428"
        role="group"
        aria-label="24-hour dial of your day. Select a segment for details."
      >
        <defs>
          <linearGradient id={`light${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--dial-free-start)" />
            <stop offset="1" stopColor="var(--dial-free-end)" />
          </linearGradient>

          <pattern
            id={`hatch${uid}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="var(--dial-hatch-bg)" />
            <rect
              width="2.4"
              height="6"
              fill="var(--dial-hatch-stripe)"
              fillOpacity="0.9"
            />
          </pattern>
        </defs>

        {/* Recessed track and clean inner dial face */}
        <circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke="var(--dial-track)"
          strokeWidth={W + 10}
        />
        <circle cx={C} cy={C} r={inner - 5} fill="var(--dial-lens)" />
        <circle
          cx={C}
          cy={C}
          r={inner - 5}
          fill="none"
          stroke="var(--dial-ring-border)"
          strokeWidth="1"
        />
        <circle
          cx={C}
          cy={C}
          r={outer + 5}
          fill="none"
          stroke="var(--dial-ring-border)"
          strokeWidth="1"
        />

        {/* Hour ticks and labels sit inside the ring, leaving the outside for the prayers */}
        {Array.from({ length: 24 }, (_, h) => {
          const major = h % 6 === 0;
          const [ax, ay] = point(h * 60, inner - 8);
          const [bx, by] = point(h * 60, inner - (major ? 15 : 11));
          return (
            <line
              key={h}
              x1={ax}
              y1={ay}
              x2={bx}
              y2={by}
              stroke="var(--dial-tick)"
              strokeOpacity={major ? 0.72 : 0.3}
              strokeWidth={major ? 1.2 : 0.9}
            />
          );
        })}
        {HOUR_LABELS.map(([m, text]) => {
          const [lx, ly] = point(m, inner - 27);
          return (
            <text
              key={m}
              x={lx}
              y={ly + 3.5}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="500"
              fill="var(--dial-hour-text)"
              fontFamily="var(--sans)"
              letterSpacing="0.06em"
            >
              {text}
            </text>
          );
        })}

        {/* The day itself */}
        <g>
          {timeline.segments.map((s, i) => {
            const isFree = s.kind === "free";
            const isConflict = s.kind === "conflict";
            const active = selected === i;
            const isHovered = hovered === i;
            const dim = selected !== null && !active && !isHovered;
            const inset = Math.min(1.6, s.duration * 0.1);
            const full = s.duration === 1440;
            const a = s.start + inset;
            const b = s.end - inset;
            const d = full
              ? `${arc(0, 720, R)}${arc(720, 1440, R).replace("M", "L")}`
              : arc(a, b, R);
            const width = active
              ? W + 7
              : isHovered
                ? W + 4
                : isFree
                  ? W + 3
                  : W - 5;

            // Commitments are painted slice by slice in the colour of the sky at that minute.
            const slices: { d: string; color: string }[] = [];
            if (!isFree && !isConflict) {
              const n = Math.max(1, Math.ceil((b - a) / SLICE));
              const step = (b - a) / n;
              for (let k = 0; k < n; k++) {
                const from = a + k * step;
                const to = Math.min(b, from + step + (k < n - 1 ? 0.5 : 0));
                slices.push({
                  d: arc(from, to, R),
                  color: skyColorAt(from + step / 2, anchors),
                });
              }
            }

            return (
              <g
                key={`${s.kind}-${s.start}-${s.end}-${i}`}
                className="seg-group"
                data-testid={`button-dial-${s.start}`}
                tabIndex={0}
                role="button"
                aria-pressed={active}
                aria-label={segmentLabel(s)}
                onClick={() => onSelect(active ? null : i)}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() =>
                  setHovered((cur) => (cur === i ? null : cur))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(active ? null : i);
                  }
                  if (e.key === "Escape") onSelect(null);
                }}
              >
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={W + 32}
                />
                <g
                  className="seg"
                  opacity={
                    dim ? 0.3 : isFree ? 1 : active || isHovered ? 1 : 0.9
                  }
                >
                  {isFree || isConflict ? (
                    <>
                      {isFree && (
                        <path
                          className="seg-draw"
                          d={d}
                          fill="none"
                          stroke="var(--dial-free-outline)"
                          strokeLinecap="butt"
                          strokeWidth={width + 2}
                        />
                      )}
                      <path
                        className="seg-draw"
                        d={d}
                        fill="none"
                        stroke={
                          isConflict ? `url(#hatch${uid})` : `url(#light${uid})`
                        }
                        strokeLinecap="butt"
                        strokeWidth={width}
                      />
                    </>
                  ) : (
                    slices.map((sl, k) => (
                      <path
                        key={k}
                        className="seg-draw"
                        d={sl.d}
                        fill="none"
                        stroke={
                          s.kind === "masjid" ? "var(--sand-glow)" : sl.color
                        }
                        style={
                          s.kind === "masjid"
                            ? undefined
                            : { filter: "saturate(.42) brightness(.82)" }
                        }
                        strokeLinecap="butt"
                        strokeWidth={width}
                      />
                    ))
                  )}
                </g>
                <path d={d} stroke="transparent" strokeWidth={54} fill="none" />
                <path
                  className="seg-focus"
                  d={d}
                  strokeLinecap="butt"
                  strokeWidth={W + 12}
                />
              </g>
            );
          })}
        </g>

        {hasNow && now > 0 && (
          <path
            d={arc(0, now, R)}
            fill="none"
            stroke="var(--bg-bottom)"
            strokeWidth={W + 9}
            strokeOpacity={selected === null ? 0.57 : 0.25}
            pointerEvents="none"
          />
        )}
        {/* The five prayers as fine labelled marks */}
        <g className="prayer-marks" pointerEvents="none">
          {prayerMarks.map((p) => {
            const [ax, ay] = point(p.minute, inner - 3);
            const [bx, by] = point(p.minute, outer + 9);
            const [lx, ly] = point(p.minute, outer + 14);
            const cos = Math.cos((p.minute / 1440) * Math.PI * 2 - Math.PI / 2);
            const sin = Math.sin((p.minute / 1440) * Math.PI * 2 - Math.PI / 2);
            const anchor =
              cos > 0.35 ? "start" : cos < -0.35 ? "end" : "middle";
            const dy = sin > 0.6 ? 10 : sin < -0.6 ? -2 : 4;
            return (
              <g key={p.name}>
                <line
                  x1={ax}
                  y1={ay}
                  x2={bx}
                  y2={by}
                  stroke="var(--dial-prayer-tick)"
                  strokeOpacity="0.95"
                  strokeWidth="1.4"
                />
                <text
                  x={lx}
                  y={ly + dy}
                  textAnchor={anchor}
                  fontSize="13"
                  fontWeight="500"
                  fill="var(--dial-prayer-text)"
                  fontFamily="var(--sans)"
                  letterSpacing="0.02em"
                >
                  {p.name}
                </text>
              </g>
            );
          })}
        </g>

        {/* Current time: a crisp indicator hand */}
        {hasNow && (
          <g className="now-hand" pointerEvents="none">
            <g>
              <line
                x1={hx1}
                y1={hy1}
                x2={hx2}
                y2={hy2}
                stroke="var(--dial-now)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx={hx2} cy={hy2} r="3.8" fill="var(--dial-now)">
                <title>Now</title>
              </circle>
            </g>
          </g>
        )}
      </svg>
      <div className="timepiece-center">{children}</div>
    </div>
  );
}
