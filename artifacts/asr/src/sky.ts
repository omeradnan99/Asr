import { calculatePrayerTimes, type PrayerTimes } from "./engine/prayers";
import type { Commitment, Settings } from "./engine/types";

/**
 * "The sky keeps the time."
 * One 24-hour sky palette drives the background, the dial, the Plan ribbon and the charts.
 * Every screen asks this module for the colour of the sky at a given minute, so nothing drifts.
 */

export interface SkyAnchors {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export type SkyPhase = "night" | "predawn" | "morning" | "afternoon" | "sunset";

/** Clock-hour fallback used when no location is set. */
export const DEFAULT_ANCHORS: SkyAnchors = {
  fajr: 5 * 60 + 15,
  dhuhr: 12 * 60 + 45,
  asr: 16 * 60 + 30,
  maghrib: 18 * 60 + 15,
  isha: 20 * 60 + 15,
};

export function anchorsFromPrayers(p: PrayerTimes): SkyAnchors {
  return { fajr: p.Fajr, dhuhr: p.Dhuhr, asr: p.Asr, maghrib: p.Maghrib, isha: p.Isha };
}

type RGB = [number, number, number];

/** The palette, in the order the sky moves through it. */
export const SKY = {
  night: "#101a4a",
  deepNight: "#0c1338",
  firstLight: "#30307a",
  dawnRose: "#a65f80",
  sunrise: "#dd9a6c",
  morning: "#5488be",
  noon: "#6a9fc6",
  afternoon: "#6492be",
  gold: "#d2a05e",
  sunset: "#e07c44",
  dusk: "#8b4a7e",
  nightfall: "#2c2b70",
} as const;

const DAY = 1440;
const mod = (n: number) => ((n % DAY) + DAY) % DAY;

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildStops(a: SkyAnchors): [number, RGB][] {
  const raw: [number, string][] = [
    [a.fajr - 95, SKY.deepNight],
    [a.fajr, SKY.firstLight],
    [a.fajr + 50, SKY.dawnRose],
    [a.fajr + 95, SKY.sunrise],
    [a.fajr + 175, SKY.morning],
    [a.dhuhr, SKY.noon],
    [a.asr, SKY.afternoon],
    [a.maghrib - 55, SKY.gold],
    [a.maghrib, SKY.sunset],
    [a.maghrib + 35, SKY.dusk],
    [a.isha, SKY.nightfall],
    [a.isha + 70, SKY.night],
  ];
  return raw
    .map(([m, c]) => [mod(m), hexToRgb(c)] as [number, RGB])
    .sort((x, y) => x[0] - y[0]);
}

const cache = new Map<string, [number, RGB][]>();
function stopsFor(a: SkyAnchors): [number, RGB][] {
  const key = `${a.fajr}|${a.dhuhr}|${a.asr}|${a.maghrib}|${a.isha}`;
  let s = cache.get(key);
  if (!s) {
    s = buildStops(a);
    cache.set(key, s);
  }
  return s;
}

function skyRgbAt(minute: number, anchors: SkyAnchors): RGB {
  const stops = stopsFor(anchors);
  const m = mod(minute);
  let lo = stops[stops.length - 1];
  let hi = stops[0];
  for (let i = 0; i < stops.length; i++) {
    if (stops[i][0] <= m) {
      lo = stops[i];
      hi = stops[(i + 1) % stops.length];
    }
  }
  const span = mod(hi[0] - lo[0]) || DAY;
  const t = mod(m - lo[0]) / span;
  const mix = (i: number) => Math.round(lo[1][i] + (hi[1][i] - lo[1][i]) * t);
  return [mix(0), mix(1), mix(2)];
}

const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const blend = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/** The colour of the sky at a minute of the day (any number; wraps around midnight). */
export function skyColorAt(minute: number, anchors: SkyAnchors = DEFAULT_ANCHORS): string {
  return css(skyRgbAt(minute, anchors));
}

export const PRAYER_NAMES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;

/**
 * Where the sky turns: calculated prayer times when a location is set, otherwise the prayer
 * times already in the schedule, otherwise plain clock hours.
 */
export function anchorsFor(settings: Settings, commitments: Commitment[] = []): SkyAnchors {
  if (settings.location) {
    return anchorsFromPrayers(
      calculatePrayerTimes({
        lat: settings.location.lat,
        lng: settings.location.lng,
        tz: settings.location.tz,
        method: settings.prayerMethod,
        school: settings.juristicSchool,
      }),
    );
  }
  const at = (name: string, fallback: number) => commitments.find((c) => c.name === name)?.start ?? fallback;
  const a: SkyAnchors = {
    fajr: at("Fajr", DEFAULT_ANCHORS.fajr),
    dhuhr: at("Dhuhr", DEFAULT_ANCHORS.dhuhr),
    asr: at("Asr", DEFAULT_ANCHORS.asr),
    maghrib: at("Maghrib", DEFAULT_ANCHORS.maghrib),
    isha: at("Isha", DEFAULT_ANCHORS.isha),
  };
  const ordered = a.fajr < a.dhuhr && a.dhuhr < a.asr && a.asr < a.maghrib && a.maghrib < a.isha;
  return ordered ? a : DEFAULT_ANCHORS;
}

const ABYSS: RGB = [5, 8, 20];

/**
 * Background tokens for the current minute. The screen always stays dark: the sky colour is only
 * an undertone, strongest near the horizon, and the stars and moon fade as the day brightens.
 */
export function skyBackgroundVars(minute: number, anchors: SkyAnchors = DEFAULT_ANCHORS): Record<string, string> {
  const sky = skyRgbAt(minute, anchors);
  const light = Math.min(1, Math.max(0, ((0.2126 * sky[0] + 0.7152 * sky[1] + 0.0722 * sky[2]) / 255 - 0.1) / 0.42));
  return {
    "--sky-now": css(sky),
    "--sky-top": css(blend(sky, ABYSS, 0.84)),
    "--sky-mid": css(blend(sky, ABYSS, 0.76)),
    "--sky-low": css(blend(sky, ABYSS, 0.64)),
    "--sky-glow": `rgba(${sky[0]}, ${sky[1]}, ${sky[2]}, 0.3)`,
    "--dune-far": css(blend(sky, ABYSS, 0.8)),
    "--star-opacity": (1 - light * 0.78).toFixed(2),
    "--moon-opacity": (1 - light * 0.6).toFixed(2),
  };
}

/** Evenly spaced gradient stops from midnight to midnight, for linear sky gradients. */
export function skyGradientStops(
  anchors: SkyAnchors = DEFAULT_ANCHORS,
  count = 48,
): { offset: number; color: string }[] {
  return Array.from({ length: count + 1 }, (_, i) => ({
    offset: i / count,
    color: skyColorAt((i / count) * DAY, anchors),
  }));
}

/** A CSS gradient of the sky between two minutes of the day. */
export function skyGradientCss(
  start: number,
  end: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
  direction = "180deg",
): string {
  const span = end > start ? end - start : end + DAY - start;
  const steps = Math.max(2, Math.min(8, Math.round(span / 45) + 1));
  const colors = Array.from({ length: steps }, (_, i) =>
    skyColorAt(start + (span * i) / (steps - 1), anchors),
  );
  return `linear-gradient(${direction}, ${colors.join(", ")})`;
}

/** Which part of the day the background should show. */
export function skyPhase(minute: number, anchors: SkyAnchors = DEFAULT_ANCHORS): SkyPhase {
  const m = mod(minute);
  const within = (from: number, to: number) => mod(m - from) < mod(to - from);
  if (within(anchors.fajr - 75, anchors.fajr + 95)) return "predawn";
  if (within(anchors.fajr + 95, anchors.dhuhr)) return "morning";
  if (within(anchors.dhuhr, anchors.maghrib - 60)) return "afternoon";
  if (within(anchors.maghrib - 60, anchors.maghrib + 50)) return "sunset";
  return "night";
}
