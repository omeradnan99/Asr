import { DEFAULT_SETTINGS, EXAMPLE_COMMITMENTS } from "./engine/defaults";
import { isValidMinute } from "./engine/time";
import type { Category, Commitment, JuristicSchool, PrayerMethod, Settings, UserLocation } from "./engine/types";

export const STORAGE_KEY = "asr.v2";

export interface AppState {
  commitments: Commitment[];
  settings: Settings;
  /** true while the schedule is still the untouched example */
  isExample: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultState(): AppState {
  return {
    commitments: EXAMPLE_COMMITMENTS.map((c) => ({ ...c })),
    settings: { ...DEFAULT_SETTINGS },
    isExample: true,
  };
}

const CATEGORIES: Category[] = ["sleep", "work", "masjid", "other"];

function sanitizeCommitment(raw: unknown): Commitment | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.name !== "string") return null;
  if (!CATEGORIES.includes(r.category as Category)) return null;
  if (!isValidMinute(r.start) || !isValidMinute(r.end) || r.start === r.end) return null;
  const flexible = r.flexible === true;
  const c: Commitment = {
    id: r.id,
    name: r.name.slice(0, 80),
    category: r.category as Category,
    start: r.start,
    end: r.end,
    flexible,
  };
  if (flexible) {
    if (!isValidMinute(r.earliest) || !isValidMinute(r.latest)) return null;
    c.earliest = r.earliest;
    c.latest = r.latest;
  }
  return c;
}

const PRAYER_METHODS: PrayerMethod[] = ["ISNA", "MWL", "UmmAlQura", "Karachi", "Egyptian"];

function sanitizeLocation(raw: unknown): UserLocation | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const lat = Number(r.lat);
  const lng = Number(r.lng);
  if (typeof r.label !== "string" || !Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  const tz = typeof r.tz === "string" && r.tz.length <= 64 ? r.tz : undefined;
  return { label: r.label.slice(0, 80), lat, lng, ...(tz ? { tz } : {}) };
}

/** Parse stored JSON, falling back to the example for anything unusable. */
export function parseState(text: string | null): AppState {
  if (!text) return defaultState();
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    if (!data || typeof data !== "object" || !Array.isArray(data.commitments)) return defaultState();
    const commitments = data.commitments
      .map(sanitizeCommitment)
      .filter((c): c is Commitment => c !== null);
    const s = (data.settings ?? {}) as Record<string, unknown>;
    const sleep = Number(s.sleepTargetMinutes);
    const minWin = Number(s.minWindowMinutes);
    const isExample = data.isExample === true;
    const prayerMethod: PrayerMethod = PRAYER_METHODS.includes(s.prayerMethod as PrayerMethod)
      ? (s.prayerMethod as PrayerMethod)
      : DEFAULT_SETTINGS.prayerMethod;
    const juristicSchool: JuristicSchool = s.juristicSchool === "hanafi" ? "hanafi" : "standard";
    const location = sanitizeLocation(s.location);
    return {
      commitments: isExample ? EXAMPLE_COMMITMENTS.map((c) => ({ ...c })) : commitments,
      isExample,
      settings: {
        sleepTargetMinutes:
          Number.isFinite(sleep) && sleep >= 120 && sleep <= 840
            ? Math.round(sleep)
            : DEFAULT_SETTINGS.sleepTargetMinutes,
        minWindowMinutes:
          Number.isFinite(minWin) && minWin >= 5 && minWin <= 180
            ? Math.round(minWin)
            : DEFAULT_SETTINGS.minWindowMinutes,
        ramadanDays: s.ramadanDays === 29 ? 29 : 30,
        ...(location ? { location } : {}),
        prayerMethod,
        juristicSchool,
      },
    };
  } catch {
    return defaultState();
  }
}

export function loadState(storage: StorageLike | null): AppState {
  if (!storage) return defaultState();
  try {
    return parseState(storage.getItem(STORAGE_KEY));
  } catch {
    return defaultState();
  }
}

/** Returns false when storage is unavailable (private mode, quota). The app keeps working in memory. */
export function saveState(storage: StorageLike | null, state: AppState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetState(storage: StorageLike | null): AppState {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  return defaultState();
}

export function getBrowserStorage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
