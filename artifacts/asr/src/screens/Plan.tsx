import { useMemo, useState } from "react";
import { Editor } from "../components/Editor";
import { CATEGORY_LABEL, buildTimeline } from "../engine/schedule";
import { formatCompact, formatRange, formatTime } from "../engine/time";
import type { Category, Commitment, Settings } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  storageOk: boolean;
  onChange: (commitments: Commitment[]) => void;
  onSettings: (s: Partial<Settings>) => void;
  onReset: () => void;
  openPrivacy: () => void;
}

const ORDER: Category[] = ["sleep", "work", "masjid", "other"];
const WINDOW_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

export function Plan({ state, storageOk, onChange, onSettings, onReset, openPrivacy }: Props) {
  const { commitments, settings } = state;
  const [editing, setEditing] = useState<{ initial: Commitment | null; category: Category } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const timeline = useMemo(() => buildTimeline(commitments, settings.minWindowMinutes), [commitments, settings.minWindowMinutes]);
  const conflictNames = new Set(timeline.conflicts.flatMap((c) => [c.a, c.b]));
  const short = timeline.sleepMinutes < settings.sleepTargetMinutes;

  const save = (c: Commitment) => {
    const exists = commitments.some((x) => x.id === c.id);
    onChange(exists ? commitments.map((x) => (x.id === c.id ? c : x)) : [...commitments, c]);
    setEditing(null);
  };

  return (
    <div className="screen">
      <h1 className="title">Plan</h1>
      <p className="lede">Tell Asr where your day goes. Everything stays on this device.</p>

      <div className="summary">
        <div className="eyebrow">Planned sleep</div>
        <div className="big">{formatCompact(timeline.sleepMinutes)}</div>
        <p className="hint-line" style={{ marginTop: 6 }}>Target {formatCompact(settings.sleepTargetMinutes)}</p>
        {short && <p className="error" role="status" style={{ marginTop: 10 }}>Planned sleep is below your target. Consider protecting more sleep before looking for extra time.</p>}
        {timeline.conflicts.length > 0 && (
          <p className="error" role="status" style={{ marginTop: 10 }}>
            Overlaps need attention: {timeline.conflicts.map((c) => `${c.a} and ${c.b}`).join("; ")}.
          </p>
        )}
        {!storageOk && <p className="error" role="status" style={{ marginTop: 10 }}>This browser is not allowing Asr to save. Your changes will last until you close the page.</p>}
      </div>

      <div className="stack">
        {ORDER.map((cat) => {
          const items = commitments.filter((c) => c.category === cat);
          return (
            <section key={cat} aria-labelledby={`g-${cat}`}>
              <div className="group-head">
                <h2 className="group-title" id={`g-${cat}`}>{CATEGORY_LABEL[cat]}</h2>
                <button className="link" onClick={() => setEditing({ initial: null, category: cat })} aria-label={`Add to ${CATEGORY_LABEL[cat]}`}>Add</button>
              </div>
              {items.length === 0 && <p className="empty">Nothing here.</p>}
              {items.map((c) => (
                <div className="row" key={c.id}>
                  <div className="main">
                    <div className="nm">{c.name}</div>
                    <div className="tm">
                      {formatRange(c.start, c.end)} · {c.flexible ? `Flexible, ${formatTime(c.earliest as number)} to ${formatTime(c.latest as number)}` : "Fixed"}
                      {conflictNames.has(c.name) ? " · Overlaps" : ""}
                    </div>
                  </div>
                  <div className="acts">
                    <button onClick={() => setEditing({ initial: c, category: c.category })} aria-label={`Edit ${c.name}`}>Edit</button>
                    <button className="danger" onClick={() => onChange(commitments.filter((x) => x.id !== c.id))} aria-label={`Remove ${c.name}`}>Remove</button>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
      </div>

      <section style={{ marginTop: 46 }} aria-labelledby="settings-h">
        <h2 className="group-title" id="settings-h">Settings</h2>
        <div className="settings">
          <div className="field">
            <label htmlFor="sleep-target">Daily sleep target (hours)</label>
            <input
              id="sleep-target" className="input" type="number" inputMode="decimal" min={2} max={14} step={0.25}
              value={settings.sleepTargetMinutes / 60}
              onChange={(e) => {
                const h = Number(e.target.value);
                if (Number.isFinite(h) && h >= 2 && h <= 14) onSettings({ sleepTargetMinutes: Math.round(h * 60) });
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="min-window">Smallest window worth counting</label>
            <select id="min-window" className="input" value={settings.minWindowMinutes} onChange={(e) => onSettings({ minWindowMinutes: Number(e.target.value) })}>
              {WINDOW_OPTIONS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
            </select>
          </div>
        </div>
      </section>

      <div className="footer-links">
        <button className="link" onClick={openPrivacy}>Privacy</button>
        {!confirmReset ? (
          <button className="link" onClick={() => setConfirmReset(true)}>Reset local data</button>
        ) : (
          <span role="alertdialog" aria-label="Confirm reset" style={{ display: "inline-flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <span className="small">Erase your schedule and settings from this device?</span>
            <button className="link" onClick={() => { onReset(); setConfirmReset(false); }}>Yes, erase</button>
            <button className="link" onClick={() => setConfirmReset(false)}>Cancel</button>
          </span>
        )}
      </div>

      {editing && <Editor initial={editing.initial} category={editing.category} onSave={save} onCancel={() => setEditing(null)} />}
    </div>
  );
}
