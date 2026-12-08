import { useMemo, useState } from "react";
import { REFLECTIONS } from "../reflections";
import { buildTimeline } from "../engine/schedule";
import { formatCompact } from "../engine/time";
import { useCountUp } from "../hooks";
import { skyColorAt, type SkyAnchors } from "../sky";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  anchors: SkyAnchors;
}

const hours = (minutes: number) => {
  const h = minutes / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
};

const W = 640;
const H = 250;
const PAD_X = 16;
const BASE = H - 34;
const TOP = 30;

export function Perspective({ state, anchors }: Props) {
  const { commitments, settings } = state;
  const days = settings.ramadanDays;
  const daily = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes).meaningfulMinutes,
    [commitments, settings.minWindowMinutes],
  );
  const total = daily * days;
  const [activeDay, setActiveDay] = useState<number>(days);
  const [quoteIdx, setQuoteIdx] = useState<number>(0);

  const d = Math.min(activeDay, days);
  const reflection = REFLECTIONS[quoteIdx] ?? REFLECTIONS[0];
  const countedTotal = useCountUp(total, 1400);
  const countedRunning = useCountUp(daily * d, 450);

  // Thirty nights as points of light, each one a little higher as the hours add up.
  const nights = useMemo(
    () =>
      Array.from({ length: days }, (_, i) => {
        const n = i + 1;
        return {
          n,
          x: PAD_X + (i / (days - 1)) * (W - PAD_X * 2),
          y: BASE - (n / days) * (BASE - TOP),
        };
      }),
    [days],
  );
  const current = nights[d - 1];
  const litPath = nights
    .slice(0, d)
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join("");
  const colWidth = (W - PAD_X * 2) / (days - 1);
  const dusk = skyColorAt(anchors.maghrib + 35, anchors);
  const firstLight = skyColorAt(anchors.fajr + 50, anchors);

  return (
    <div className="screen perspective-layout">
      <div className="perspective-main">
        <div className="persp-hero-block">
          <h1 className="persp-total">
            <span aria-hidden="true">{hours(Math.round(countedTotal))}</span>
            <span className="sr-only">{hours(total)}</span> <span className="persp-unit">hours.</span>
          </h1>
          <p className="persp-caption">Potential personal time this Ramadan.</p>
          <p className="persp-sub">
            {formatCompact(daily)} a day across {days} days.
          </p>
        </div>

        <div className="nights-wrap">
          <div className="nights-readout" aria-live="polite">
            <span className="nights-day">
              {d === 1 ? "After the first night" : `After ${d} nights`}
            </span>
            <span className="nights-hours">
              <span aria-hidden="true">{hours(Math.round(countedRunning))}</span>
              <span className="sr-only">{hours(daily * d)}</span> <span className="nights-unit">hours</span>
            </span>
          </div>

          <svg
            className="nights"
            viewBox={`0 0 ${W} ${H}`}
            role="group"
            aria-label={`${days} nights of Ramadan. Choose a night to see the running total.`}
          >
            <defs>
              <linearGradient id="nights-rise" gradientUnits="userSpaceOnUse" x1={PAD_X} y1="0" x2={W - PAD_X} y2="0">
                <stop offset="0" stopColor={dusk} />
                <stop offset="0.55" stopColor={firstLight} />
                <stop offset="1" stopColor="#fff6e2" />
              </linearGradient>
              <linearGradient id="nights-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff6e2" stopOpacity="0.5" />
                <stop offset="1" stopColor="#fff6e2" stopOpacity="0" />
              </linearGradient>
              <filter id="nights-glow" filterUnits="userSpaceOnUse" x="-20" y="-20" width={W + 40} height={H + 40}>
                <feGaussianBlur stdDeviation="4.5" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            <line x1={PAD_X} y1={BASE} x2={W - PAD_X} y2={BASE} stroke="#dfe6f7" strokeOpacity="0.16" strokeWidth="1" />

            {/* The running total: a thread of light through the nights so far */}
            {d > 1 && (
              <path className="nights-thread" d={litPath} fill="none" stroke="url(#nights-rise)" strokeWidth="1.6" strokeLinecap="round" />
            )}
            <line
              className="nights-beam"
              x1={current.x}
              y1={current.y}
              x2={current.x}
              y2={BASE}
              stroke="url(#nights-beam)"
              strokeWidth="2"
            />

            {nights.map((p) => {
              const lit = p.n <= d;
              const isCurrent = p.n === d;
              return (
                <g
                  key={p.n}
                  className={`night ${lit ? "is-lit" : ""} ${isCurrent ? "is-current" : ""}`}
                  style={{ "--i": p.n } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isCurrent}
                  aria-label={`Night ${p.n}: ${hours(daily * p.n)} hours so far`}
                  onClick={() => setActiveDay(p.n)}
                  onMouseEnter={() => setActiveDay(p.n)}
                  onFocus={() => setActiveDay(p.n)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveDay(p.n);
                    }
                  }}
                >
                  <rect x={p.x - colWidth / 2} y={0} width={colWidth} height={H} fill="transparent" />
                  <circle
                    className="night-point"
                    cx={p.x}
                    cy={p.y}
                    r={isCurrent ? 6 : lit ? 3.4 : 2.2}
                    fill={isCurrent ? "#ffffff" : lit ? "#fbefd4" : "#8fa0c8"}
                    fillOpacity={lit ? 1 : 0.55}
                    filter={lit ? "url(#nights-glow)" : undefined}
                  />
                  <circle className="night-focus" cx={p.x} cy={p.y} r="11" fill="none" stroke="#ffffff" strokeWidth="1.5" />
                </g>
              );
            })}

            {[1, 10, 20, days].map((n) => (
              <text
                key={n}
                x={nights[n - 1].x}
                y={H - 10}
                textAnchor={n === 1 ? "start" : n === days ? "end" : "middle"}
                fontSize="13"
                fill="#c3cee6"
                fontFamily="var(--sans)"
              >
                {n === 1 ? "Night 1" : n}
              </text>
            ))}
          </svg>
        </div>
      </div>

      <div className="perspective-side">
        <section className="reflection-editorial" aria-label="Reflections">
          <blockquote key={quoteIdx} className="reflection-quote">
            {reflection.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <cite>{reflection.ref}</cite>
          </blockquote>

          <div className="reflection-dots" role="tablist" aria-label="Choose reflection">
            {REFLECTIONS.map((r, i) => (
              <button
                key={r.ref}
                type="button"
                role="tab"
                aria-selected={i === quoteIdx}
                aria-label={`Reflection ${i + 1}`}
                className={`dot-btn ${i === quoteIdx ? "active" : ""}`}
                onClick={() => setQuoteIdx(i)}
              />
            ))}
          </div>
        </section>

        <div className="persp-footnotes">
          <p>Translation by Marmaduke Pickthall, 1930 (public domain).</p>
          <p>
            Informed by general sleep guidance: adults are advised to sleep at least seven hours a night on a regular basis (Watson et al., Sleep 2015). Asr offers no medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
