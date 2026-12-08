import { useEffect, useMemo, useState } from "react";
import {
  CITIES,
  PRAYER_METHOD_META,
  calculatePrayerTimes,
  defaultMethodForCoords,
  nearestCityLabel,
} from "../engine/prayers";
import { SCHEDULE_PRESETS } from "../engine/presets";
import { formatCompact, formatTime } from "../engine/time";
import type { Commitment, PrayerMethod, Settings } from "../engine/types";

interface Props {
  settings: Settings;
  onSettings: (s: Partial<Settings>) => void;
  onApplyPreset: (commitments: Commitment[]) => void;
  onReset: () => void;
  onClose: () => void;
}

const WINDOW_OPTIONS = [15, 30, 45, 60];
const METHODS = Object.keys(PRAYER_METHOD_META) as PrayerMethod[];

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function PreferencesSheet({ settings, onSettings, onApplyPreset, onReset, onClose }: Props) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [geoMsg, setGeoMsg] = useState("");
  const [geoBusy, setGeoBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sleepPct = ((settings.sleepTargetMinutes - 360) / (600 - 360)) * 100;

  const calculatedPrayers = useMemo(() => {
    if (!settings.location) return null;
    return calculatePrayerTimes({
      lat: settings.location.lat,
      lng: settings.location.lng,
      tz: settings.location.tz,
      method: settings.prayerMethod,
      school: settings.juristicSchool,
    });
  }, [settings.location, settings.prayerMethod, settings.juristicSchool]);

  const handleDetectLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoMsg("Geolocation unavailable. Select a city below.");
      return;
    }
    setGeoBusy(true);
    setGeoMsg("Detecting location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = nearestCityLabel(lat, lng);
        onSettings({
          location: { label, lat, lng },
          prayerMethod: defaultMethodForCoords(lat, lng),
        });
        setGeoMsg(`Updated to ${label}`);
        setGeoBusy(false);
      },
      () => {
        setGeoMsg("Location permission declined. Select a city below.");
        setGeoBusy(false);
      },
      { timeout: 8000 },
    );
  };

  const handleCitySelect = (label: string) => {
    const found = CITIES.find((c) => c.label === label);
    if (!found) return;
    setGeoMsg("");
    onSettings({
      location: { label: found.label, lat: found.lat, lng: found.lng, tz: found.tz },
      prayerMethod: found.defaultMethod,
    });
  };

  return (
    <div className="sheet-backdrop" onMouseDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="glass-sheet prefs-sheet" role="dialog" aria-modal="true" aria-labelledby="prefs-title">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-header">
          <h2 id="prefs-title" className="sheet-title">Preferences</h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="prefs-body">
          {/* Prayer Times & Location */}
          <div className="pref-section">
            <div className="pref-row-head">
              <span className="pref-label">Prayer times & location</span>
              {settings.location && <span className="field-hint">{settings.location.label}</span>}
            </div>
            <div className="quiz-location-row">
              <button
                type="button"
                className="glass-ghost-sm"
                onClick={handleDetectLocation}
                disabled={geoBusy}
              >
                {geoBusy ? "Detecting…" : "Use my location"}
              </button>
              <select
                className="glass-input glass-select"
                aria-label="Choose city for prayer times"
                value={
                  settings.location && CITIES.some((c) => c.label === settings.location?.label)
                    ? settings.location.label
                    : ""
                }
                onChange={(e) => handleCitySelect(e.target.value)}
              >
                <option value="" disabled>
                  {settings.location ? settings.location.label : "Select a city…"}
                </option>
                {CITIES.map((c) => (
                  <option key={c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            {geoMsg && <p className="field-hint">{geoMsg}</p>}

            <span className="pref-label">Juristic school (Dhuhr & Asr)</span>
            <div className="seg-group-row">
              <button
                type="button"
                className={`seg-btn ${settings.juristicSchool === "standard" ? "active" : ""}`}
                aria-pressed={settings.juristicSchool === "standard"}
                onClick={() => onSettings({ juristicSchool: "standard" })}
              >
                Standard
              </button>
              <button
                type="button"
                className={`seg-btn ${settings.juristicSchool === "hanafi" ? "active" : ""}`}
                aria-pressed={settings.juristicSchool === "hanafi"}
                onClick={() => onSettings({ juristicSchool: "hanafi" })}
              >
                Hanafi
              </button>
            </div>
            <p className="field-hint">
              Hanafi applies the later Asr shadow ratio and post-zenith Dhuhr margin.
            </p>

            <label htmlFor="pref-method" className="pref-label">Calculation method</label>
            <select
              id="pref-method"
              className="glass-input glass-select"
              value={settings.prayerMethod}
              onChange={(e) => onSettings({ prayerMethod: e.target.value as PrayerMethod })}
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {PRAYER_METHOD_META[m].label}
                </option>
              ))}
            </select>

            {calculatedPrayers && (
              <div className="prayer-strip compact" aria-label="Active 15-minute prayer windows">
                {(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const).map((name) => (
                  <div key={name} className="prayer-chip">
                    <span className="prayer-chip-name">{name}</span>
                    <span className="prayer-chip-time">{formatTime(calculatedPrayers[name])}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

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
              Everything stays on this device in local storage. Prayer times are calculated offline — no servers, no analytics, and no tracking.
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
