import { useMemo, useState } from "react";
import { REFLECTIONS } from "../reflections";
import { buildTimeline } from "../engine/schedule";
import { formatCompact } from "../engine/time";
import type { AppState } from "../store";

interface Props {
  state: AppState;
}

const hours = (minutes: number) => {
  const h = minutes / 60;
  return Number.isInteger(h) ? String(h) : h.toFixed(1);
};

export function Perspective({ state }: Props) {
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
  const dayList = useMemo(() => Array.from({ length: days }, (_, i) => i + 1), [days]);
  const reflection = REFLECTIONS[quoteIdx] ?? REFLECTIONS[0];

  return (
    <div className="screen perspective-layout">
      {/* Left: Monthly total & luminous 29/30-day progression */}
      <div className="perspective-main">
        <div className="persp-hero-block">
          <h1 className="persp-total" aria-live="polite">
            {hours(total)} <span className="persp-unit">hours.</span>
          </h1>
          <p className="persp-caption">Potential personal time this Ramadan.</p>
          <p className="persp-sub">
            {formatCompact(daily)} a day across {days} days.
          </p>
        </div>

        {/* Continuous luminous glass-point progression */}
        <div className="constellation-wrap" aria-label={`Ramadan ${days}-day luminous progression`}>
          <div className="constellation-grid" role="group" aria-label="Select a day of Ramadan">
            {dayList.map((n) => {
              const lit = n <= d;
              const isCurrent = n === d;
              const heightPct = 24 + (n / days) * 76;
              return (
                <button
                  key={n}
                  type="button"
                  className={`day-pillar ${lit ? "is-lit" : ""} ${isCurrent ? "is-current" : ""}`}
                  aria-label={`Day ${n}: ${hours(daily * n)} cumulative hours`}
                  aria-pressed={isCurrent}
                  onClick={() => setActiveDay(n)}
                  onMouseEnter={() => setActiveDay(n)}
                >
                  <span className="day-beam" style={{ height: `${heightPct}%` }} />
                  <span className="day-orb" />
                </button>
              );
            })}
          </div>

          <div className="constellation-readout" aria-live="polite">
            <span className="constellation-day">Day {d} of {days}</span>
            <span className="constellation-hours">{hours(daily * d)} hours</span>
          </div>
        </div>
      </div>

      {/* Right: Verified English reflections sitting directly on the atmosphere */}
      <div className="perspective-side">
        <section className="reflection-editorial" aria-label="Reflections">
          <blockquote className="reflection-quote">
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
