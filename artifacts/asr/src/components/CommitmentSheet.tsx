import { useEffect, useState } from "react";
import { ACTIVITIES, PRAYER_DURATION, getActivityDef, type ActivityName } from "../engine/activities";
import { flexSpan, withinPermittedRange } from "../engine/schedule";
import { formatDuration, formatRange, mod, parseClock, spanMinutes, toClock } from "../engine/time";
import type { Commitment } from "../engine/types";

interface Props {
  initial: Commitment | null;
  defaultStart?: number;
  defaultEnd?: number;
  onSave: (c: Commitment) => void;
  onRemove?: (id: string) => void;
  onCancel: () => void;
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function CommitmentSheet({ initial, defaultStart, defaultEnd, onSave, onRemove, onCancel }: Props) {
  const initialDef = initial ? getActivityDef(initial.name) : ACTIVITIES[3]; // default Work when adding
  const [activityName, setActivityName] = useState<ActivityName>(initialDef.name);

  const initStart = initial?.start ?? defaultStart ?? initialDef.defaultStart;
  const initEnd = initialDef.isPrayer
    ? mod(initStart + PRAYER_DURATION)
    : initial?.end ?? defaultEnd ?? mod(initStart + initialDef.defaultDuration);

  const [start, setStart] = useState(toClock(initStart));
  const [end, setEnd] = useState(toClock(initEnd));
  const [flexible, setFlexible] = useState(initialDef.isPrayer ? false : (initial?.flexible ?? false));
  const [earliest, setEarliest] = useState(toClock(initial?.earliest ?? mod(initStart - 60)));
  const [latest, setLatest] = useState(toClock(initial?.latest ?? mod(initEnd + 60)));
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const activeDef = getActivityDef(activityName);
  const isPrayer = activeDef.isPrayer;

  const s = parseClock(start);
  const rawE = parseClock(end);
  const effectiveEnd = isPrayer ? (s !== null ? mod(s + PRAYER_DURATION) : null) : rawE;
  const duration = s !== null && effectiveEnd !== null ? spanMinutes(s, effectiveEnd) : 0;

  const selectActivity = (name: ActivityName) => {
    const def = getActivityDef(name);
    setActivityName(name);
    setError("");
    if (def.isPrayer) {
      setFlexible(false);
      const curStart = s ?? def.defaultStart;
      setEnd(toClock(mod(curStart + PRAYER_DURATION)));
    } else if (!initial && defaultStart === undefined) {
      // When adding fresh, suggest sensible default times for the chosen activity
      setStart(toClock(def.defaultStart));
      setEnd(toClock(mod(def.defaultStart + def.defaultDuration)));
    } else if (s !== null && duration === PRAYER_DURATION) {
      setEnd(toClock(mod(s + def.defaultDuration)));
    }
  };

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (s === null) return setError("Enter a valid start time.");
    if (effectiveEnd === null) return setError("Enter a valid end time.");
    if (duration === 0) return setError("Start and end must be different times.");

    const commitment: Commitment = {
      id: initial?.id ?? newId(),
      name: activeDef.name,
      category: activeDef.category,
      start: s,
      end: effectiveEnd,
      flexible: isPrayer ? false : flexible,
    };

    if (!isPrayer && flexible) {
      const a = parseClock(earliest);
      const b = parseClock(latest);
      if (a === null || b === null) return setError("Enter the earliest start and latest finish.");
      commitment.earliest = a;
      commitment.latest = b;
      if (flexSpan(commitment) < duration) return setError("Permitted range is shorter than the session.");
      if (!withinPermittedRange(commitment)) return setError("Start and end must sit within the permitted range.");
    }

    onSave(commitment);
  }

  return (
    <div className="sheet-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onCancel()}>
      <div className="glass-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="sheet-title" className="sheet-title">{initial ? "Edit session" : "Add to my day"}</h2>
          <button type="button" className="sheet-close" onClick={onCancel} aria-label="Close">×</button>
        </div>

        <form className="sheet-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <span className="field-label">Activity</span>
            <div className="activity-grid" role="radiogroup" aria-label="Choose activity">
              {ACTIVITIES.map((a) => {
                const active = activityName === a.name;
                return (
                  <button
                    key={a.name}
                    type="button"
                    className={`activity-pill ${active ? "active" : ""}`}
                    aria-pressed={active}
                    onClick={() => selectActivity(a.name)}
                  >
                    <span>{a.name}</span>
                    {a.isPrayer && <span className="prayer-tag">15m</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {isPrayer ? (
            <div className="field">
              <label htmlFor="c-start">Prayer time</label>
              <input
                id="c-start"
                className="glass-input"
                type="time"
                value={start}
                onChange={(x) => {
                  setStart(x.target.value);
                  const nextS = parseClock(x.target.value);
                  if (nextS !== null) setEnd(toClock(mod(nextS + PRAYER_DURATION)));
                }}
              />
              {s !== null && effectiveEnd !== null && (
                <p className="field-hint">
                  15-minute prayer window · {formatRange(s, effectiveEnd)}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="two-col">
                <div className="field">
                  <label htmlFor="c-start">Start</label>
                  <input id="c-start" className="glass-input" type="time" value={start} onChange={(x) => setStart(x.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="c-end">End</label>
                  <input id="c-end" className="glass-input" type="time" value={end} onChange={(x) => setEnd(x.target.value)} />
                </div>
              </div>

              {duration > 0 && (
                <p className="field-hint">
                  {formatDuration(duration)}{s !== null && effectiveEnd !== null && effectiveEnd < s ? " · continues past midnight" : ""}
                </p>
              )}

              <div className="toggle-row">
                <div>
                  <div className="toggle-title">Flexible timing</div>
                  <div className="toggle-sub">Allow Asr to shift this session when making room.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={flexible}
                  className={`glass-switch ${flexible ? "on" : ""}`}
                  onClick={() => {
                    const next = !flexible;
                    setFlexible(next);
                    if (next && s !== null && effectiveEnd !== null) {
                      setEarliest(toClock(mod(s - 60)));
                      setLatest(toClock(mod(effectiveEnd + 60)));
                    }
                  }}
                >
                  <span className="glass-switch-thumb" />
                </button>
              </div>

              {flexible && (
                <div className="two-col">
                  <div className="field">
                    <label htmlFor="c-early">Earliest start</label>
                    <input id="c-early" className="glass-input" type="time" value={earliest} onChange={(x) => setEarliest(x.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="c-late">Latest finish</label>
                    <input id="c-late" className="glass-input" type="time" value={latest} onChange={(x) => setLatest(x.target.value)} />
                  </div>
                </div>
              )}
            </>
          )}

          {error && <p className="sheet-error" role="alert">{error}</p>}

          <div className="sheet-footer">
            {initial && onRemove ? (
              <button type="button" className="quiet-danger" onClick={() => onRemove(initial.id)}>
                Remove
              </button>
            ) : <span />}
            <div className="sheet-footer-right">
              <button type="button" className="glass-ghost" onClick={onCancel}>Cancel</button>
              <button type="submit" className="glass-primary">Save</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
