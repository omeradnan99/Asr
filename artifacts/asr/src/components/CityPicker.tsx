import { useEffect, useRef, useState } from "react";
import {
  CITIES,
  defaultMethodForCoords,
  nearestCityLabel,
} from "../engine/prayers";
import type { UserLocation, PrayerMethod } from "../engine/types";
import { ControlIcon } from "./ControlIcon";
import { Modal } from "./Modal";

interface Props {
  current: UserLocation;
  onChoose: (location: UserLocation, method: PrayerMethod) => void;
  onDismiss: () => void;
}

export function CityPicker({ current, onChoose, onDismiss }: Props) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  useEffect(
    () => () => {
      pending.current = false;
    },
    [],
  );
  function dismiss() {
    pending.current = false;
    onDismiss();
  }
  function choose(location: UserLocation, method: PrayerMethod) {
    dismiss();
    onChoose(location, method);
  }
  function detect() {
    if (!navigator.geolocation) {
      setError("Location unavailable. Choose a city instead.");
      return;
    }
    pending.current = true;
    setLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!pending.current) return;
        const { latitude: lat, longitude: lng } = coords;
        choose(
          { lat, lng, label: nearestCityLabel(lat, lng) },
          defaultMethodForCoords(lat, lng),
        );
      },
      () => {
        if (!pending.current) return;
        pending.current = false;
        setLoading(false);
        setError("Could not access location. Choose a city instead.");
      },
      { timeout: 8000 },
    );
  }
  const matches = CITIES.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase()),
  ).sort(
    (a, b) =>
      Number(b.label === current.label) - Number(a.label === current.label) ||
      a.label.localeCompare(b.label),
  );
  return (
    <Modal
      titleId="city-title"
      className="setup-sheet city-sheet"
      onClose={dismiss}
    >
      <div className="sheet-header">
        <h2 className="sheet-title" id="city-title">
          Choose a city
        </h2>
        <button className="quiz-skip" onClick={dismiss}>
          Cancel
        </button>
      </div>
      <input
        type="search"
        aria-label="Search cities"
        placeholder="Search cities"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button
        className="detect-city"
        data-testid="button-detect-city"
        onClick={detect}
        disabled={loading}
      >
        <ControlIcon name="locate" />
        {loading ? "Finding your location…" : "Use my location"}
      </button>
      <div role="status" className="quiz-hint">
        {error}
      </div>
      <div className="city-results" key={query}>
        {!matches.length && <p role="status">No matches. Try another city.</p>}
        {matches.map(({ label, lat, lng, tz, defaultMethod }) => (
          <button
            key={label}
            aria-current={label === current.label ? "true" : undefined}
            onClick={() => choose({ label, lat, lng, tz }, defaultMethod)}
          >
            {label}
            {label === current.label && <ControlIcon name="check" />}
          </button>
        ))}
      </div>
    </Modal>
  );
}
