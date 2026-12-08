import { useId } from "react";

interface Props {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  nudgeStep?: number;
  accent?: string;
  compact?: boolean;
}

export function TimeSlider({
  label,
  valueLabel,
  min,
  max,
  step = 15,
  value,
  onChange,
  nudgeStep,
  accent,
  compact = false,
}: Props) {
  const id = useId();
  const clamped = Math.min(max, Math.max(min, value));
  const pct = max > min ? ((clamped - min) / (max - min)) * 100 : 0;
  const delta = nudgeStep ?? step;

  const nudge = (dir: -1 | 1) => {
    const next = Math.min(max, Math.max(min, clamped + dir * delta));
    onChange(next);
  };

  return (
    <div className={`slider-field ${compact ? "compact" : ""}`}>
      <div className="slider-head">
        <label htmlFor={id} className="slider-label">{label}</label>
        <span className="slider-val">{valueLabel}</span>
      </div>
      <div className="slider-row">
        {nudgeStep !== 0 && (
          <button
            type="button"
            className="nudge-btn"
            aria-label={`Decrease ${label}`}
            onClick={() => nudge(-1)}
            disabled={clamped <= min}
          >
            −
          </button>
        )}
        <div className="slider-track-wrap">
          <input
            id={id}
            type="range"
            className="asr-range"
            min={min}
            max={max}
            step={step}
            value={clamped}
            onChange={(e) => onChange(Number(e.target.value))}
            style={
              {
                "--pct": `${pct}%`,
                "--accent": accent ?? "var(--candle)",
              } as React.CSSProperties
            }
          />
        </div>
        {nudgeStep !== 0 && (
          <button
            type="button"
            className="nudge-btn"
            aria-label={`Increase ${label}`}
            onClick={() => nudge(1)}
            disabled={clamped >= max}
          >
            +
          </button>
        )}
      </div>
    </div>
  );
}
