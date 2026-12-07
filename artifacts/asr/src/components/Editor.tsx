import { useEffect, useRef, useState } from "react";
import { CATEGORY_LABEL, flexSpan, withinPermittedRange } from "../engine/schedule";
import { formatDuration, parseClock, spanMinutes, toClock } from "../engine/time";
import type { Category, Commitment } from "../engine/types";

interface Props {
  initial: Commitment | null;
  category: Category;
  onSave: (c: Commitment) => void;
  onCancel: () => void;
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`);

export function Editor({ initial, category, onSave, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [cat, setCat] = useState<Category>(initial?.category ?? category);
  const [start, setStart] = useState(toClock(initial?.start ?? 9 * 60));
  const [end, setEnd] = useState(toClock(initial?.end ?? 10 * 60));
  const [flexible, setFlexible] = useState(initial?.flexible ?? false);
  const [earliest, setEarliest] = useState(toClock(initial?.earliest ?? initial?.start ?? 8 * 60));
  const [latest, setLatest] = useState(toClock(initial?.latest ?? initial?.end ?? 12 * 60));
  const [error, setError] = useState("");
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const s = parseClock(start);
  const e = parseClock(end);
  const duration = s !== null && e !== null ? spanMinutes(s, e) : 0;

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!name.trim()) return setError("Give this commitment a name.");
    if (s === null || e === null) return setError("Enter a valid start and end time.");
    if (duration === 0) return setError("Start and end must be different times.");
    const c: Commitment = { id: initial?.id ?? newId(), name: name.trim().slice(0, 80), category: cat, start: s, end: e, flexible };
    if (flexible) {
      const a = parseClock(earliest);
      const b = parseClock(latest);
      if (a === null || b === null) return setError("Enter the earliest start and latest finish.");
      c.earliest = a;
      c.latest = b;
      if (flexSpan(c) < duration) return setError("The permitted range is shorter than the commitment itself.");
      if (!withinPermittedRange(c)) return setError("The start and end must sit inside the permitted range.");
    }
    onSave(c);
  }

  return (
    <div className="sheet-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onCancel()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="editor-h">
        <h2 id="editor-h">{initial ? "Edit commitment" : "Add commitment"}</h2>
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="c-name">Name</label>
            <input id="c-name" ref={first} className="input" value={name} maxLength={80} onChange={(x) => setName(x.target.value)} placeholder="For example, Commute" autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="c-cat">Category</label>
            <select id="c-cat" className="input" value={cat} onChange={(x) => setCat(x.target.value as Category)}>
              {(Object.keys(CATEGORY_LABEL) as Category[]).map((k) => <option key={k} value={k}>{CATEGORY_LABEL[k]}</option>)}
            </select>
          </div>
          <div className="two">
            <div className="field">
              <label htmlFor="c-start">Start</label>
              <input id="c-start" className="input" type="time" value={start} onChange={(x) => setStart(x.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="c-end">End</label>
              <input id="c-end" className="input" type="time" value={end} onChange={(x) => setEnd(x.target.value)} />
            </div>
          </div>
          {duration > 0 && (
            <p className="hint-line">
              {formatDuration(duration)}{s !== null && e !== null && e < s ? ", continuing past midnight" : ""}
            </p>
          )}
          <fieldset>
            <legend className="hint-line" style={{ padding: 0 }}>Timing</legend>
            <div className="choice">
              <label><input type="radio" name="flex" checked={!flexible} onChange={() => setFlexible(false)} /><span>Fixed</span></label>
              <label><input type="radio" name="flex" checked={flexible} onChange={() => setFlexible(true)} /><span>Flexible</span></label>
            </div>
          </fieldset>
          {flexible && (
            <div className="two">
              <div className="field">
                <label htmlFor="c-early">Earliest start</label>
                <input id="c-early" className="input" type="time" value={earliest} onChange={(x) => setEarliest(x.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="c-late">Latest finish</label>
                <input id="c-late" className="input" type="time" value={latest} onChange={(x) => setLatest(x.target.value)} />
              </div>
            </div>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
            <button type="submit" className="primary">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}
