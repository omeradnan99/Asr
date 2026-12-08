import { useMemo, useRef, useState } from "react";
import { TimeSlider } from "../components/TimeSlider";
import { REFLECTIONS } from "../reflections";
import { buildTimeline } from "../engine/schedule";
import { formatCompact } from "../engine/time";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  setDays: (d: 29 | 30) => void;
}

const hours = (minutes: number) => {
  const h = minutes / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
};

export function Perspective({ state, setDays }: Props) {
  const { commitments, settings } = state;
  const days = settings.ramadanDays;
  const daily = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes).meaningfulMinutes,
    [commitments, settings.minWindowMinutes],
  );
  const total = daily * days;
  const [day, setDay] = useState<number>(days);
  const [quoteIdx, setQuoteIdx] = useState<number>(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const d = Math.min(day, days);

  const W = 440, H = 176, padX = 10, padY = 14;
  const x = (n: number) => padX + (n / days) * (W - padX * 2);
  const y = (m: number) => H - padY - (total ? (m / total) * (H - padY * 2) : 0);
  const cum = (n: number) => daily * n;
  const path = `M${x(0)} ${y(0)} L${x(days)} ${y(total)}`;
  const activePath = `M${x(0)} ${y(0)} L${x(d)} ${y(cum(d))}`;
  const area = `${activePath} L${x(d)} ${H - padY} L${x(0)} ${H - padY} Z`;

  const scrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const ratio = (clientX - rect.left) / rect.width;
    const nextDay = Math.round(ratio * days);
    setDay(Math.min(days, Math.max(1, nextDay)));
  };

  const reflection = REFLECTIONS[quoteIdx] ?? REFLECTIONS[0];

  return (
    <div className="screen stage-split perspective-stage">
      {/* Left: Hero Ramadan projection + interactive draggable chart */}
      <div className="stage-panel">
        <div className="persp-head">
          <div>
            <h1 className="title compact-title">Perspective</h1>
            <p className="lede compact-lede">Small windows add up across the month.</p>
          </div>
          <div className="seg-switch" role="radiogroup" aria-label="Length of Ramadan">
            {([29, 30] as const).map((n) => (
              <button
                key={n}
                type="button"
                className={days === n ? "active" : ""}
                aria-pressed={days === n}
                onClick={() => setDays(n)}
              >
                {n} days
              </button>
            ))}
          </div>
        </div>

        <div className="persp-hero">
          <div className="big-number compact-big" aria-live="polite">
            {hours(total)} <span className="unit">hours</span>
          </div>
          <p className="hero-caption">Potential personal time this Ramadan.</p>
          <p className="small">
            {formatCompact(daily)} a day from your schedule across {days} days.
          </p>
        </div>

        <div className="glass-card chart-card">
          <svg
            ref={svgRef}
            className="interactive-chart"
            viewBox={`0 0 ${W} ${H + 22}`}
            role="img"
            aria-label={`Cumulative potential personal time across ${days} days, reaching ${hours(total)} hours. Drag or click to inspect any day.`}
            onPointerDown={(e) => {
              dragging.current = true;
              (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
              scrubFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (dragging.current) scrubFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              dragging.current = false;
            }}
          >
            <defs>
              <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#E8D2A5" stopOpacity="0.34" />
                <stop offset="1" stopColor="#E8D2A5" stopOpacity="0" />
              </linearGradient>
              <filter id="lineGlow" filterUnits="userSpaceOnUse" x="-10" y="-10" width="460" height="210">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            {/* subtle baseline & full projection */}
            <line x1={x(0)} x2={x(days)} y1={H - padY} y2={H - padY} stroke="#A49D90" strokeOpacity="0.2" strokeWidth="1" />
            <path d={path} stroke="#E8D2A5" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
            <path d={area} fill="url(#areaFill)" />
            <path d={activePath} stroke="#E8D2A5" strokeWidth="2.5" fill="none" filter="url(#lineGlow)" />
            <line x1={x(d)} x2={x(d)} y1={y(cum(d))} y2={H - padY} stroke="#F4EFE5" strokeOpacity="0.45" strokeWidth="1" />
            <circle cx={x(d)} cy={y(cum(d))} r="6" fill="#F4EFE5" />
            <circle cx={x(d)} cy={y(cum(d))} r="12" fill="#E8D2A5" fillOpacity="0.18" />
            <text x={x(0)} y={H + 14} fontSize="11" fill="#A49D90" fontFamily="var(--sans)">Day 1</text>
            <text x={x(Math.round(days / 2))} y={H + 14} fontSize="11" fill="#A49D90" textAnchor="middle" fontFamily="var(--sans)">Day {Math.round(days / 2)}</text>
            <text x={x(days)} y={H + 14} fontSize="11" fill="#A49D90" textAnchor="end" fontFamily="var(--sans)">Day {days}</text>
          </svg>

          <TimeSlider
            compact
            label={`By Day ${d}`}
            valueLabel={`${hours(cum(d))} hours`}
            min={1}
            max={days}
            step={1}
            value={d}
            onChange={setDay}
            accent="var(--champagne)"
          />
        </div>
      </div>

      {/* Right: Reflections carousel + compact sleep note */}
      <div className="stage-panel persp-right">
        <section className="glass-card reflection-card" aria-label="Reflections">
          <div className="card-head">
            <span className="eyebrow">Reflection {quoteIdx + 1} of {REFLECTIONS.length}</span>
            <div className="pill-row">
              {REFLECTIONS.map((r, i) => (
                <button
                  key={r.ref}
                  type="button"
                  className={`mini-pill ${i === quoteIdx ? "active" : ""}`}
                  aria-label={`Show reflection ${i + 1}`}
                  onClick={() => setQuoteIdx(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>

          <blockquote className="quote featured-quote">
            {reflection.lines.map((l) => <p key={l}>{l}</p>)}
            <cite>{reflection.ref}</cite>
          </blockquote>

          <div className="reflection-nav">
            <button
              type="button"
              className="mini-pill"
              onClick={() => setQuoteIdx((i) => (i - 1 + REFLECTIONS.length) % REFLECTIONS.length)}
            >
              ← Previous
            </button>
            <button
              type="button"
              className="mini-pill"
              onClick={() => setQuoteIdx((i) => (i + 1) % REFLECTIONS.length)}
            >
              Next →
            </button>
          </div>
        </section>

        <div className="glass-card footnotes-card">
          <p className="small">Translation by Marmaduke Pickthall, 1930 (public domain).</p>
          <p className="small" style={{ marginTop: 8 }}>
            Asr is informed by general sleep guidance: adults are advised to sleep at least seven hours a night on a regular basis
            (Watson et al., Sleep 2015;38(6):843–844). Asr does not measure sleep or body rhythms and offers no medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
