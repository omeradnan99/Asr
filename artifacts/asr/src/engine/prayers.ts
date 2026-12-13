import { PRAYER_DURATION } from "./activities";
import { mod, spanMinutes } from "./time";
import type { Commitment, JuristicSchool, PrayerMethod } from "./types";

export interface PrayerTimes {
  Fajr: number;
  Dhuhr: number;
  Asr: number;
  Maghrib: number;
  Isha: number;
}

export interface CityPreset {
  label: string;
  lat: number;
  lng: number;
  tz: string;
  defaultMethod: PrayerMethod;
}

export const PRAYER_METHOD_META: Record<
  PrayerMethod,
  { label: string; fajrAngle: number; ishaAngle?: number; ishaOffsetMin?: number }
> = {
  ISNA: { label: "ISNA (North America)", fajrAngle: 15, ishaAngle: 15 },
  MWL: { label: "Muslim World League", fajrAngle: 18, ishaAngle: 17 },
  UmmAlQura: { label: "Umm al-Qura (Makkah)", fajrAngle: 18.5, ishaOffsetMin: 90 },
  Karachi: { label: "University of Karachi", fajrAngle: 18, ishaAngle: 18 },
  Egyptian: { label: "Egyptian General Authority", fajrAngle: 19.5, ishaAngle: 17.5 },
};

export const CITIES: CityPreset[] = [
  { label: "Chicago, US", lat: 41.8781, lng: -87.6298, tz: "America/Chicago", defaultMethod: "ISNA" },
  { label: "New York, US", lat: 40.7128, lng: -74.006, tz: "America/New_York", defaultMethod: "ISNA" },
  { label: "Los Angeles, US", lat: 34.0522, lng: -118.2437, tz: "America/Los_Angeles", defaultMethod: "ISNA" },
  { label: "Houston, US", lat: 29.7604, lng: -95.3698, tz: "America/Chicago", defaultMethod: "ISNA" },
  { label: "Dallas, US", lat: 32.7767, lng: -96.797, tz: "America/Chicago", defaultMethod: "ISNA" },
  { label: "Detroit, US", lat: 42.3314, lng: -83.0458, tz: "America/Detroit", defaultMethod: "ISNA" },
  { label: "Atlanta, US", lat: 33.749, lng: -84.388, tz: "America/New_York", defaultMethod: "ISNA" },
  { label: "San Francisco, US", lat: 37.7749, lng: -122.4194, tz: "America/Los_Angeles", defaultMethod: "ISNA" },
  { label: "Toronto, CA", lat: 43.6532, lng: -79.3832, tz: "America/Toronto", defaultMethod: "ISNA" },
  { label: "London, UK", lat: 51.5074, lng: -0.1278, tz: "Europe/London", defaultMethod: "MWL" },
  { label: "Birmingham, UK", lat: 52.4862, lng: -1.8904, tz: "Europe/London", defaultMethod: "MWL" },
  { label: "Paris, FR", lat: 48.8566, lng: 2.3522, tz: "Europe/Paris", defaultMethod: "MWL" },
  { label: "Berlin, DE", lat: 52.52, lng: 13.405, tz: "Europe/Berlin", defaultMethod: "MWL" },
  { label: "Istanbul, TR", lat: 41.0082, lng: 28.9784, tz: "Europe/Istanbul", defaultMethod: "MWL" },
  { label: "Cairo, EG", lat: 30.0444, lng: 31.2357, tz: "Africa/Cairo", defaultMethod: "Egyptian" },
  { label: "Makkah, SA", lat: 21.4225, lng: 39.8262, tz: "Asia/Riyadh", defaultMethod: "UmmAlQura" },
  { label: "Madinah, SA", lat: 24.4672, lng: 39.6112, tz: "Asia/Riyadh", defaultMethod: "UmmAlQura" },
  { label: "Riyadh, SA", lat: 24.7136, lng: 46.6753, tz: "Asia/Riyadh", defaultMethod: "UmmAlQura" },
  { label: "Dubai, AE", lat: 25.2048, lng: 55.2708, tz: "Asia/Dubai", defaultMethod: "UmmAlQura" },
  { label: "Doha, QA", lat: 25.2854, lng: 51.531, tz: "Asia/Qatar", defaultMethod: "UmmAlQura" },
  { label: "Amman, JO", lat: 31.9454, lng: 35.9284, tz: "Asia/Amman", defaultMethod: "MWL" },
  { label: "Karachi, PK", lat: 24.8607, lng: 67.0011, tz: "Asia/Karachi", defaultMethod: "Karachi" },
  { label: "Lahore, PK", lat: 31.5204, lng: 74.3587, tz: "Asia/Karachi", defaultMethod: "Karachi" },
  { label: "Islamabad, PK", lat: 33.6844, lng: 73.0479, tz: "Asia/Karachi", defaultMethod: "Karachi" },
  { label: "Dhaka, BD", lat: 23.8103, lng: 90.4125, tz: "Asia/Dhaka", defaultMethod: "Karachi" },
  { label: "Mumbai, IN", lat: 19.076, lng: 72.8777, tz: "Asia/Kolkata", defaultMethod: "Karachi" },
  { label: "Delhi, IN", lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata", defaultMethod: "Karachi" },
  { label: "Jakarta, ID", lat: -6.2088, lng: 106.8456, tz: "Asia/Jakarta", defaultMethod: "MWL" },
  { label: "Kuala Lumpur, MY", lat: 3.139, lng: 101.6869, tz: "Asia/Kuala_Lumpur", defaultMethod: "MWL" },
  { label: "Singapore, SG", lat: 1.3521, lng: 103.8198, tz: "Asia/Singapore", defaultMethod: "MWL" },
  { label: "Sydney, AU", lat: -33.8688, lng: 151.2093, tz: "Australia/Sydney", defaultMethod: "MWL" },
  { label: "Melbourne, AU", lat: -37.8136, lng: 144.9631, tz: "Australia/Melbourne", defaultMethod: "MWL" },
  { label: "Casablanca, MA", lat: 33.5731, lng: -7.5898, tz: "Africa/Casablanca", defaultMethod: "MWL" },
  { label: "Lagos, NG", lat: 6.5244, lng: 3.3792, tz: "Africa/Lagos", defaultMethod: "Egyptian" },
  { label: "Nairobi, KE", lat: -1.2921, lng: 36.8219, tz: "Africa/Nairobi", defaultMethod: "Egyptian" },
  { label: "Johannesburg, ZA", lat: -26.2041, lng: 28.0473, tz: "Africa/Johannesburg", defaultMethod: "MWL" },
];

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function fixAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function solarPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.02 * Math.sin(2 * g * D2R));
  const e = 23.439 - 0.00000036 * D;
  const RA =
    Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D / 15;
  const raFix = ((RA % 24) + 24) % 24;
  const eqTime = q / 15 - raFix;
  const eqFix = eqTime > 12 ? eqTime - 24 : eqTime < -12 ? eqTime + 24 : eqTime;
  const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
  return { decl, eqTime: eqFix };
}

function hourAngle(angleDeg: number, lat: number, decl: number): number | null {
  const num = -Math.sin(angleDeg * D2R) - Math.sin(lat * D2R) * Math.sin(decl * D2R);
  const den = Math.cos(lat * D2R) * Math.cos(decl * D2R);
  const val = num / den;
  if (val < -1 || val > 1) return null;
  return (Math.acos(val) * R2D) / 15;
}

function asrHourAngle(shadowFactor: number, lat: number, decl: number): number {
  const angleRad = Math.atan(1 / (shadowFactor + Math.tan(Math.abs(lat - decl) * D2R)));
  const num = Math.sin(angleRad) - Math.sin(lat * D2R) * Math.sin(decl * D2R);
  const den = Math.cos(lat * D2R) * Math.cos(decl * D2R);
  const clamped = Math.max(-1, Math.min(1, num / den));
  return (Math.acos(clamped) * R2D) / 15;
}

function toMinute(hours: number): number {
  return mod(Math.round(hours * 60));
}

export interface PrayerCalcInput {
  lat: number;
  lng: number;
  method: PrayerMethod;
  school: JuristicSchool;
  date?: Date;
  /** Optional IANA timezone (e.g. "America/Chicago"). Takes precedence over local device offset. */
  tz?: string;
  /** Explicit timezone offset from UTC in hours (e.g. -6 for CST, +3 for Makkah). */
  tzOffsetHours?: number;
}

/** Resolve UTC offset in hours for an IANA timezone on a given date using Intl (zero dependencies). */
export function tzOffsetForIana(tz: string, date: Date): number | null {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour) % 24,
      Number(parts.minute),
      Number(parts.second),
    );
    return Math.round((asUtc - date.getTime()) / 60000) / 60;
  } catch {
    return null;
  }
}

function solarDay(input: PrayerCalcInput) {
  const d = input.date ?? new Date();
  const tz =
    input.tzOffsetHours ??
    (input.tz ? tzOffsetForIana(input.tz, d) : null) ??
    -d.getTimezoneOffset() / 60;
  const jd = julianDate(d.getFullYear(), d.getMonth() + 1, d.getDate()) - input.lng / 360;
  const { decl, eqTime } = solarPosition(jd + 0.5);

  const solarNoon = 12 + tz - input.lng / 15 - eqTime;
  const sunHorizon = hourAngle(0.833, input.lat, decl) ;
  return { solarNoon, decl, horizon: sunHorizon };
}

/** Conservative local bounds: 15 minutes after sunrise to 10 before transit. */
export function duhaWindow(input:PrayerCalcInput) {
  const {solarNoon,horizon}=solarDay(input);
  if(horizon===null)return null;
  const start=Math.ceil((solarNoon-horizon)*60)+15;
  const end=Math.floor(solarNoon*60)-10;
  return start>=0 && start<end && end<1440 ? {start,end} : null;
}

/** Pure, offline astronomical calculation of the 5 daily prayer times in minutes after midnight. */
export function calculatePrayerTimes(input: PrayerCalcInput): PrayerTimes {
  const {solarNoon,decl,horizon}=solarDay(input);
  const sunHorizon=horizon??6;
  const sunrise = solarNoon - sunHorizon;
  const sunset = solarNoon + sunHorizon;
  const nightHours = 24 - (sunset - sunrise);

  const meta = PRAYER_METHOD_META[input.method];
  const fajrHa = hourAngle(meta.fajrAngle, input.lat, decl);
  const fajrHours =
    fajrHa !== null ? solarNoon - fajrHa : sunrise - (meta.fajrAngle / 60) * nightHours;

  // Hanafi includes a slightly later post-zenith Dhuhr margin (+2m vs +1m) and 2x shadow for Asr.
  const dhuhrMarginMin = input.school === "hanafi" ? 2 : 1;
  const dhuhrHours = solarNoon + dhuhrMarginMin / 60;

  const asrShadow = input.school === "hanafi" ? 2 : 1;
  const asrHours = solarNoon + asrHourAngle(asrShadow, input.lat, decl);

  const maghribHours = sunset + 1 / 60;

  let ishaHours: number;
  if (meta.ishaOffsetMin !== undefined) {
    ishaHours = sunset + meta.ishaOffsetMin / 60;
  } else {
    const ishaAngle = meta.ishaAngle ?? 15;
    const ishaHa = hourAngle(ishaAngle, input.lat, decl);
    ishaHours =
      ishaHa !== null ? solarNoon + ishaHa : sunset + (ishaAngle / 60) * nightHours;
  }

  return {
    Fajr: toMinute(fajrHours),
    Dhuhr: toMinute(dhuhrHours),
    Asr: toMinute(asrHours),
    Maghrib: toMinute(maghribHours),
    Isha: toMinute(ishaHours),
  };
}

/** Update the 5 prayer commitments to match calculated prayer times, preserving any custom duration the user set. */
export function applyPrayerTimesToSchedule(
  commitments: Commitment[],
  times: PrayerTimes,
): Commitment[] {
  const prayerNames: (keyof PrayerTimes)[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const seen = new Set<string>();
  const updated = commitments.map((c) => {
    if (prayerNames.includes(c.name as keyof PrayerTimes)) {
      const key = c.name as keyof PrayerTimes;
      seen.add(key);
      const start = times[key];
      const existingDuration = spanMinutes(c.start, c.end);
      return {
        ...c,
        category: "masjid" as const,
        start,
        end: mod(start + existingDuration),
        flexible: false,
        earliest: undefined,
        latest: undefined,
      };
    }
    return c;
  });

  for (const name of prayerNames) {
    if (!seen.has(name)) {
      const start = times[name];
      updated.push({
        id: `prayer-${name.toLowerCase()}`,
        name,
        category: "masjid",
        start,
        end: mod(start + PRAYER_DURATION),
        flexible: false,
      });
    }
  }
  return updated;
}

/** Find the nearest offline city name within ~120km, otherwise format clean coordinates. */
export function nearestCityLabel(lat: number, lng: number): string {
  let best: CityPreset | null = null;
  let bestDist = Infinity;
  for (const city of CITIES) {
    const dLat = (city.lat - lat) * 111;
    const dLng = (city.lng - lng) * 111 * Math.cos(lat * D2R);
    const dist = Math.hypot(dLat, dLng);
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }
  if (best && bestDist <= 120) return best.label;
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`;
}

export function defaultMethodForCoords(lat: number, lng: number): PrayerMethod {
  // North America
  if (lng >= -170 && lng <= -50 && lat >= 15) return "ISNA";
  // Arabian Peninsula
  if (lng >= 34 && lng <= 60 && lat >= 12 && lat <= 32) return "UmmAlQura";
  // South Asia
  if (lng >= 60 && lng <= 95 && lat >= 5 && lat <= 38) return "Karachi";
  // Egypt / North-East Africa
  if (lng >= 24 && lng <= 36 && lat >= 15 && lat <= 32) return "Egyptian";
  return "MWL";
}
