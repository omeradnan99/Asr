import { useMemo, useState } from "react";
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
  const daily = useMemo(() => buildTimeline(commitments, settings.minWindowMinutes).meaningfulMinutes, [commitments, settings.minWindowMinutes]);
  const total = daily * days;
  const [day, setDay] = useState<number>(days);
  const d = Math.min(day, days);

  const W = 400, H = 170, padX = 6, padY = 12;
  const x = (n: number) => padX + (n / days) * (W - padX * 2);
  const y = (m: number) => H - padY - (total ? (m / total) * (H - padY * 2) : 0);
  const cum = (n: number) => daily * n;
  const path = `M${x(0)} ${y(0)} L${x(days)} ${y(total)}`;
  const area = `${path} L${x(days)} ${H - padY} L${x(0)} ${H - padY} Z`;

  return (
    <div className="screen">
      <h1 className="title">Perspective</h1>
      <p className="lede">Small windows add up across the month.</p>

      <div className="seg-toggle choice" role="radiogroup" aria-label="Length of Ramadan">
        {[29, 30].map((n) => (
          <label key={n}>
            <input type="radio" name="days" checked={days === n} onChange={() => setDays(n as 29 | 30)} />
            <span>{n} days</span>
          </label>
        ))}
      </div>

      <div className="big-number" aria-live="polite">{hours(total)} <span style={{ fontSize: "0.4em" }}>hours</span></div>
      <p className="hero-caption" style={{ fontSize: 16 }}>Potential personal time this Ramadan.</p>
      <p className="small" style={{ marginTop: 6 }}>
        {formatCompact(daily)} a day from your schedule, {days} days. This is time that is free, not a plan for how it is used.
      </p>

      <div className="chart">
        <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={`Cumulative potential personal time across ${days} days, reaching ${hours(total)} hours.`}>
          <defs>
            <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#E8D2A5" stopOpacity="0.30" />
              <stop offset="1" stopColor="#E8D2A5" stopOpacity="0" />
            </linearGradient>
            <filter id="lineGlow" filterUnits="userSpaceOnUse" x="-10" y="-10" width="420" height="200">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <path d={area} fill="url(#areaFill)" />
          <path d={path} stroke="#E8D2A5" strokeWidth="2" fill="none" filter="url(#lineGlow)" />
          <line x1={x(d)} x2={x(d)} y1={y(cum(d))} y2={H - padY} stroke="#F4EFE5" strokeOpacity="0.4" strokeWidth="1" />
          <circle cx={x(d)} cy={y(cum(d))} r="5" fill="#F4EFE5" />
          <text x={x(0)} y={H + 14} fontSize="11" fill="#A49D90" fontFamily="var(--sans)">Day 1</text>
          <text x={x(days)} y={H + 14} fontSize="11" fill="#A49D90" textAnchor="end" fontFamily="var(--sans)">Day {days}</text>
        </svg>
        <label className="sr-only" htmlFor="scrub">Choose a day of Ramadan</label>
        <input id="scrub" className="scrub" type="range" min={1} max={days} value={d} onChange={(e) => setDay(Number(e.target.value))} />
        <p className="scrub-read" aria-live="polite">
          By day {d}: <b>{hours(cum(d))} hours</b>
        </p>
      </div>

      <section className="quotes" aria-label="Reflections">
        {REFLECTIONS.map((r) => (
          <blockquote key={r.ref} className="quote" style={{ margin: 0 }}>
            {r.lines.map((l) => <p key={l}>{l}</p>)}
            <cite>{r.ref}</cite>
          </blockquote>
        ))}
      </section>
      <p className="note">Translation by Marmaduke Pickthall, 1930 (public domain).</p>
      <p className="note">
        Asr is informed by general sleep guidance: adults are advised to sleep at least seven hours a night on a regular basis
        (Watson et al., Sleep 2015;38(6):843–844). Asr does not measure sleep or body rhythms and offers no medical advice.
      </p>
    </div>
  );
}
