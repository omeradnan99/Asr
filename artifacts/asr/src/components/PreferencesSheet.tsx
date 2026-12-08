import { useEffect, useState } from "react";
import { SCHEDULE_PRESETS } from "../engine/presets";
import { formatCompact } from "../engine/time";
import type { Commitment, Settings } from "../engine/types";

interface Props {
  settings: Settings;
  onSettings: (s: Partial<Settings>) => void;
  onApplyPreset: (commitments: Commitment[]) => void;
  onReset: () => void;
  onClose: () => void;
}

const WINDOW_OPTIONS = [15, 30, 45, 60];

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function PreferencesSheet({ settings, onSettings, onApplyPreset, onReset, onClose }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sleepPct = ((settings.sleepTargetMinutes - 360) / (600 - 360)) * 100;

  return (
    <div className="sheet-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="glass-sheet prefs-sheet" role="dialog" aria-modal="true" aria-labelledby="prefs-title">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="prefs-title" className="sheet-title">Preferences</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="prefs-body">
          {/* Sleep target */}
          <div className="pref-section">
            <div className="pref-row-head">
              <label htmlFor="pref-sleep" className="pref-label">Protected sleep target</label>
              <span className="pref-val">{formatCompact(settings.sleepTargetMinutes)}</span>
            </div>
            <input
              id="pref-sleep"
              type="range"
              className="moon-range"
              min={360}
              max={600}
              step={15}
              value={Math.min(600, Math.max(360, settings.sleepTargetMinutes))}
              onChange={(e) => onSettings({ sleepTargetMinutes: Number(e.target.value) })}
              style={{ "--pct": `${Math.min(100, Math.max(0, sleepPct))}%` } as React.CSSProperties}
            />
            <p className="field-hint">Asr never trades sleep for personal time. Adults are generally advised at least 7 hours.</p>
          </div>

          {/* Minimum meaningful window */}
          <div className="pref-section">
            <span className="pref-label">Smallest window worth counting</span>
            <div className="seg-group-row">
              {WINDOW_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`seg-btn ${settings.minWindowMinutes === m ? "active" : ""}`}
                  aria-pressed={settings.minWindowMinutes === m}
                  onClick={() => onSettings({ minWindowMinutes: m })}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          {/* Ramadan duration */}
          <div className="pref-section">
            <span className="pref-label">Ramadan length</span>
            <div className="seg-group-row">
              {([29, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`seg-btn ${settings.ramadanDays === d ? "active" : ""}`}
                  aria-pressed={settings.ramadanDays === d}
                  onClick={() => onSettings({ ramadanDays: d })}
                >
                  {d} days
                </button>
              ))}
            </div>
          </div>

          {/* Quick-start presets */}
          <div className="pref-section">
            <span className="pref-label">Starting schedules</span>
            <div className="preset-grid">
              {SCHEDULE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="preset-item"
                  onClick={() => {
                    onApplyPreset(p.commitments.map((c) => ({ ...c, id: newId() })));
                    onClose();
                  }}
                >
                  <span className="preset-name">{p.label}</span>
                  <span className="preset-desc">{p.summary}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Privacy */}
          <div className="pref-section pref-privacy">
            <span className="pref-label">Privacy</span>
            <p className="field-hint">
              Everything stays on this device in local storage. No accounts, no servers, no analytics, and no tracking.
              Asr is not a prayer tracker or medical tool — unallocated time is simply space for what matters to you.
            </p>
          </div>

          {/* Reset */}
          <div className="pref-reset">
            {!confirmReset ? (
              <button type="button" className="quiet-danger" onClick={() => setConfirmReset(true)}>
                Reset local data
              </button>
            ) : (
              <div className="confirm-row" role="alertdialog" aria-label="Confirm reset">
                <span className="field-hint">Erase your schedule and restore the example?</span>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="quiet-danger"
                    onClick={() => {
                      onReset();
                      setConfirmReset(false);
                      onClose();
                    }}
                  >
                    Yes, erase
                  </button>
                  <button type="button" className="glass-ghost-sm" onClick={() => setConfirmReset(false)}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
