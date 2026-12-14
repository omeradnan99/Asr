import { Modal } from "./Modal";
import { useEffect, useRef, useState } from "react";
import {
  CITIES,
  defaultMethodForCoords,
  nearestCityLabel,
} from "../engine/prayers";
import { formatCompact, formatDuration } from "../engine/time";
import type { Settings } from "../engine/types";

interface Props {
  settingsError?: string;
  settings: Settings;
  onSettings: (s: Partial<Settings>) => void;
  onClose: () => void;
}
const WINDOW_OPTIONS = [15, 30, 45, 60];
export function PreferencesSheet({
  settingsError,
  settings,
  onSettings,
  onClose,
}: Props) {
  const city = settings.location?.label;
  const [geoMsg, setGeoMsg] = useState("");
  const [geoBusy, setGeoBusy] = useState(false);

  const geoRequest = useRef(0);
  useEffect(
    () => () => {
      geoRequest.current++;
    },
    [],
  );

  const sleepPct = ((settings.sleepTargetMinutes - 360) / (600 - 360)) * 100;

  const handleDetectLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoMsg("Geolocation unavailable. Choose a city instead.");
      return;
    }
    const request = ++geoRequest.current;
    setGeoBusy(true);
    setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (request !== geoRequest.current) return;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = nearestCityLabel(lat, lng);
        onSettings({
          location: { label, lat, lng },
          prayerMethod: defaultMethodForCoords(lat, lng),
        });
        setGeoMsg("");
        setGeoBusy(false);
      },
      () => {
        if (request !== geoRequest.current) return;
        setGeoMsg("Could not get location. Choose a city instead.");
        setGeoBusy(false);
      },
      { timeout: 8000 },
    );
  };

  const handleCitySelect = (label: string) => {
    const found = CITIES.find((c) => c.label === label);
    if (!found) return;
    geoRequest.current++;
    setGeoBusy(false);
    setGeoMsg("");
    onSettings({
      location: {
        label: found.label,
        lat: found.lat,
        lng: found.lng,
        tz: found.tz,
      },
      prayerMethod: found.defaultMethod,
    });
  };

  return (
    <Modal titleId="prefs-title" className="prefs-sheet" onClose={onClose}>
      <div className="sheet-handle" aria-hidden="true" />
      <div className="sheet-header">
        <h2 id="prefs-title" className="sheet-title">
          Preferences
        </h2>
        <button
          type="button"
          className="sheet-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="prefs-body">
        {settingsError && <p role="alert">{settingsError}</p>}

        <div className="pref-section">
          <div className="pref-row-head">
            <label className="pref-label" htmlFor="pref-city">
              City
            </label>
            <button
              type="button"
              className="pref-locate"
              disabled={geoBusy}
              onClick={handleDetectLocation}
            >
              {geoBusy ? "Locating…" : "Use my location"}
            </button>
          </div>
          <select
            id="pref-city"
            className="glass-input glass-select"
            value={CITIES.some((c) => c.label === city) ? city : ""}
            onChange={(e) => handleCitySelect(e.target.value)}
          >
            <option value="" disabled>
              {city || "Choose a city"}
            </option>
            {CITIES.map((c) => (
              <option key={c.label} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
          {geoMsg && (
            <p className="field-hint" role="status">
              {geoMsg}
            </p>
          )}
        </div>
        <div className="pref-section">
          <span className="pref-label" id="asr-label">
            Asr time
          </span>
          <div
            className="seg-group-row"
            role="group"
            aria-labelledby="asr-label"
          >
            {(["standard", "hanafi"] as const).map((school) => {
              const active = settings.juristicSchool === school;
              return (
                <button
                  key={school}
                  type="button"
                  className={`seg-btn ${active ? "active" : ""}`}
                  aria-pressed={active}
                  onClick={() => onSettings({ juristicSchool: school })}
                >
                  {school === "standard" ? "Standard" : "Hanafi (later)"}
                </button>
              );
            })}
          </div>
        </div>
        <div className="pref-section">
          <div className="pref-row-head">
            <label htmlFor="pref-sleep" className="pref-label">
              Sleep goal
            </label>
            <span className="pref-val">
              {formatCompact(settings.sleepTargetMinutes)}
            </span>
          </div>
          <input
            id="pref-sleep"
            type="range"
            aria-valuetext={formatDuration(settings.sleepTargetMinutes)}
            className="moon-range"
            min={360}
            max={600}
            step={15}
            value={Math.min(600, Math.max(360, settings.sleepTargetMinutes))}
            onChange={(e) =>
              onSettings({ sleepTargetMinutes: Number(e.target.value) })
            }
            style={
              {
                "--pct": `${Math.min(100, Math.max(0, sleepPct))}%`,
              } as React.CSSProperties
            }
          />
        </div>
        <div className="pref-section">
          <span className="pref-label" id="break-label">
            Shortest break to show
          </span>
          <div
            className="seg-group-row"
            role="group"
            aria-labelledby="break-label"
          >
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
      </div>
    </Modal>
  );
}
