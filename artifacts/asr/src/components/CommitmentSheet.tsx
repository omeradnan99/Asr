import { useEffect, useRef, useState } from "react";
import { CATEGORY_LABEL, flexSpan, withinPermittedRange } from "../engine/schedule";
import { formatDuration, mod, parseClock, spanMinutes, toClock } from "../engine/time";
import type { Category, Commitment } from "../engine/types";

interface Props {
  initial: Commitment | null;
  defaultStart?: number;
  defaultEnd?: number;
  onSave: (c: Commitment) => void;
  onRemove?: (id: string) => void;
  onCancel: () => void;
}

const CATEGORIES: { id: Category; label: string }[] = [
  { id: "sleep", label: "Sleep" },
  { id: "work", label: "Work" },
  { id: "masjid", label: "Masjid" },
  { id: "other", label: "Other" },
];

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function CommitmentSheet({ initial, defaultStart, defaultEnd, onSave, onRemove, onCancel }: Props) {
  const startMin = initial?.start ?? defaultStart ?? 9 * 60;
  const endMin = initial?.end ?? defaultEnd ?? mod(startMin + 60);

  const [name, setName] = useState(initial?.name ?? "");
  const [cat, setCat] = useState<Category>(initial?.category ?? "other");
  const [start, setStart] = useState(toClock(startMin));
  const [end, setEnd] = useState(toClock(endMin));
  const [flexible, setFlexible] = useState(initial?.flexible ?? false);
  const [earliest, setEarliest] = useState(toClock(initial?.earliest ?? mod(startMin - 60)));
  const [latest, setLatest] = useState(toClock(initial?.latest ?? mod(endMin + 60)));
  const [error, setError] = useState("");
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const s = parseClock(start);
  const e = parseClock(end);
  const duration = s !== null && e !== null ? spanMinutes(s, e) : 0;

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) return setError("Give this commitment a name.");
    if (s === null || e === null) return setError("Enter a valid start and end time.");
    if (duration === 0) return setError("Start and end must be different times.");

    const commitment: Commitment = {
      id: initial?.id ?? newId(),
      name: name.trim().slice(0, 80),
      category: cat,
      start: s,
      end: e,
      flexible,
    };

    if (flexible) {
      const a = parseClock(earliest);
      const b = parseClock(latest);
      if (a === null || b === null) return setError("Enter the earliest start and latest finish.");
      commitment.earliest = a;
      commitment.latest = b;
      if (flexSpan(commitment) < duration) return setError("Permitted range is shorter than the commitment.");
      if (!withinPermittedRange(commitment)) return setError("Start and end must sit within the permitted range.");
    }

    onSave(commitment);
  }

  return (
    <div className="sheet-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onCancel()}>
      <div className="glass-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="sheet-title" className="sheet-title">{initial ? "Edit commitment" : "Add to my day"}</h2>
          <button type="button" className="sheet-close" onClick={onCancel} aria-label="Close">×</button>
        </div>

        <form className="sheet-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="c-name">Name</label>
            <input
              id="c-name"
              ref={firstRef}
              className="glass-input"
              value={name}
              maxLength={80}
              onChange={(x) => setName(x.target.value)}
              placeholder="e.g., Night sleep, Work, Iftar"
              autoComplete="off"
            />
          </div>

          <div className="field">
            <span className="field-label">Category</span>
            <div className="seg-group-row" role="radiogroup" aria-label="Category">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`seg-btn ${cat === c.id ? "active" : ""}`}
                  aria-pressed={cat === c.id}
                  title={CATEGORY_LABEL[c.id]}
                  onClick={() => setCat(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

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
              {formatDuration(duration)}{s !== null && e !== null && e < s ? " · continues past midnight" : ""}
            </p>
          )}

          <div className="toggle-row">
            <div>
              <div className="toggle-title">Flexible timing</div>
              <div className="toggle-sub">Allow Asr to shift this within a range when making room.</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={flexible}
              className={`glass-switch ${flexible ? "on" : ""}`}
              onClick={() => {
                const next = !flexible;
                setFlexible(next);
                if (next && s !== null && e !== null) {
                  setEarliest(toClock(mod(s - 60)));
                  setLatest(toClock(mod(e + 60)));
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
