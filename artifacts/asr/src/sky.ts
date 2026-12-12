import { calculatePrayerTimes, type PrayerTimes } from "./engine/prayers";
import type { Commitment, Settings } from "./engine/types";

/**
 * Time-of-day colour systems:
 * 1. Prayer-anchored 24-hour sky palette (`skyColorAt`, `skyGradientStops`, `skyGradientCss`)
 *    drives the time visualizations (24-hour dial, Plan ribbon, Make more room bars).
 * 2. Local-clock daily gradient (`dayGradientAt`, `dayThemeVars`) drives the calm
 *    warm-vanilla-to-soft-charcoal app background and contrast-safe foreground tokens.
 */

export interface SkyAnchors {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export type SkyPhase = "night" | "predawn" | "morning" | "afternoon" | "sunset";
export type DayPolarity = "light" | "dark";

/** Clock-hour fallback used when no location is set. */
export const DEFAULT_ANCHORS: SkyAnchors = {
  fajr: 5 * 60 + 15,
  dhuhr: 12 * 60 + 45,
  asr: 16 * 60 + 30,
  maghrib: 18 * 60 + 15,
  isha: 20 * 60 + 15,
};

export function anchorsFromPrayers(p: PrayerTimes): SkyAnchors {
  return {
    fajr: p.Fajr,
    dhuhr: p.Dhuhr,
    asr: p.Asr,
    maghrib: p.Maghrib,
    isha: p.Isha,
  };
}

type RGB = [number, number, number];

/** The prayer-anchored palette for time visualizations, in the order the sky moves through it. */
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

function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function relativeLuminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const css = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const blend = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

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
  return blend(lo[1], hi[1], t);
}

/** The colour of the sky at a minute of the day (any number; wraps around midnight). */
export function skyColorAt(
  minute: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
): string {
  return css(skyRgbAt(minute, anchors));
}

export const PRAYER_NAMES = [
  "Fajr",
  "Dhuhr",
  "Asr",
  "Maghrib",
  "Isha",
] as const;

/**
 * Where the sky turns: calculated prayer times when a location is set, otherwise the prayer
 * times already in the schedule, otherwise plain clock hours.
 */
export function anchorsFor(
  settings: Settings,
  commitments: Commitment[] = [],
): SkyAnchors {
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
  const at = (name: string, fallback: number) =>
    commitments.find((c) => c.name === name)?.start ?? fallback;
  const a: SkyAnchors = {
    fajr: at("Fajr", DEFAULT_ANCHORS.fajr),
    dhuhr: at("Dhuhr", DEFAULT_ANCHORS.dhuhr),
    asr: at("Asr", DEFAULT_ANCHORS.asr),
    maghrib: at("Maghrib", DEFAULT_ANCHORS.maghrib),
    isha: at("Isha", DEFAULT_ANCHORS.isha),
  };
  const ordered =
    a.fajr < a.dhuhr &&
    a.dhuhr < a.asr &&
    a.asr < a.maghrib &&
    a.maghrib < a.isha;
  return ordered ? a : DEFAULT_ANCHORS;
}

/**
 * Daily background gradient stops: warm vanilla white in the morning, light stone at midday,
 * soft warm taupe in late afternoon, deep slate in the evening, and soft charcoal overnight.
 * 23:00 through 04:00 hold identical charcoal stops so midnight is completely continuous.
 */
const DAY_GRADIENT_STOPS: { minute: number; top: RGB; bottom: RGB }[] = [
  { minute: 0, top: hexToRgb("#2F3033"), bottom: hexToRgb("#222325") }, // 00:00 soft charcoal
  { minute: 4 * 60, top: hexToRgb("#2F3033"), bottom: hexToRgb("#222325") }, // 04:00 overnight hold
  {
    minute: 5 * 60 + 30,
    top: hexToRgb("#464544"),
    bottom: hexToRgb("#3A3938"),
  }, // 05:30 early dawn
  {
    minute: 6 * 60 + 15,
    top: hexToRgb("#767676"),
    bottom: hexToRgb("#767676"),
  }, // 06:15 polarity crossover
  { minute: 7 * 60, top: hexToRgb("#FAF7F0"), bottom: hexToRgb("#F1E9DC") }, // 07:00 warm vanilla white
  { minute: 12 * 60, top: hexToRgb("#EEEAE2"), bottom: hexToRgb("#E2DDD3") }, // 12:00 light stone
  { minute: 17 * 60, top: hexToRgb("#D6CFC5"), bottom: hexToRgb("#C2BBAE") }, // 17:00 soft taupe
  {
    minute: 18 * 60 + 45,
    top: hexToRgb("#767676"),
    bottom: hexToRgb("#767676"),
  }, // 18:45 dusk crossover
  { minute: 20 * 60, top: hexToRgb("#494A4C"), bottom: hexToRgb("#35373A") }, // 20:00 evening slate
  { minute: 23 * 60, top: hexToRgb("#2F3033"), bottom: hexToRgb("#222325") }, // 23:00 soft charcoal
];

const LIGHT_INK: RGB = hexToRgb("#141517");
const LIGHT_TEXT_2: RGB = hexToRgb("#494743");
const LIGHT_TEXT_3: RGB = hexToRgb("#5B5852");
const LIGHT_ACCENT: RGB = hexToRgb("#8A6224");
const LIGHT_TARGET: RGB = hexToRgb("#000000");

const DARK_INK: RGB = hexToRgb("#F7F8FA");
const DARK_TEXT_2: RGB = hexToRgb("#B8B6B2");
const DARK_TEXT_3: RGB = hexToRgb("#A09E9A");
const DARK_ACCENT: RGB = hexToRgb("#D6BA8B");
const DARK_TARGET: RGB = hexToRgb("#FFFFFF");

/**
 * Nudges `fg` toward `target` (black in light polarity, white in dark polarity) only when
 * needed so WCAG contrast against every background stop stays at or above `minRatio`.
 */
function ensureContrast(
  fg: RGB,
  bgs: RGB[],
  minRatio: number,
  target: RGB,
): RGB {
  const minContrast = (c: RGB) =>
    Math.min(...bgs.map((bg) => contrastRatio(c, bg)));
  if (minContrast(fg) >= minRatio) return fg;
  let lo = 0;
  let hi = 1;
  let best = target;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    const candidate = blend(fg, target, mid);
    if (minContrast(candidate) >= minRatio) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

export interface DayGradient {
  top: RGB;
  mid: RGB;
  bottom: RGB;
  polarity: DayPolarity;
}

/** Interpolates the vanilla-to-charcoal background stops for any local clock minute. */
export function dayGradientAt(minute: number): DayGradient {
  const m = mod(minute);
  let lo = DAY_GRADIENT_STOPS[DAY_GRADIENT_STOPS.length - 1];
  let hi = DAY_GRADIENT_STOPS[0];
  for (let i = 0; i < DAY_GRADIENT_STOPS.length; i++) {
    if (DAY_GRADIENT_STOPS[i].minute <= m) {
      lo = DAY_GRADIENT_STOPS[i];
      hi = DAY_GRADIENT_STOPS[(i + 1) % DAY_GRADIENT_STOPS.length];
    }
  }
  const span = mod(hi.minute - lo.minute) || DAY;
  const t = mod(m - lo.minute) / span;
  const top = blend(lo.top, hi.top, t);
  const bottom = blend(lo.bottom, hi.bottom, t);
  const mid = blend(top, bottom, 0.5);

  // Pick whichever polarity achieves stronger worst-case contrast across the gradient.
  const darkTextWorst = Math.min(
    contrastRatio(LIGHT_TARGET, top),
    contrastRatio(LIGHT_TARGET, bottom),
  );
  const lightTextWorst = Math.min(
    contrastRatio(DARK_TARGET, top),
    contrastRatio(DARK_TARGET, bottom),
  );
  const polarity: DayPolarity =
    darkTextWorst >= lightTextWorst ? "light" : "dark";

  return { top, mid, bottom, polarity };
}

export interface DayTheme {
  polarity: DayPolarity;
  themeColor: string;
  vars: Record<string, string>;
}

/**
 * CSS custom properties for the daily vanilla-to-charcoal gradient and contrast-safe foregrounds.
 */
export function dayThemeVars(
  minute: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
): DayTheme {
  const g = dayGradientAt(minute);
  const bgs = [g.top, g.mid, g.bottom];
  const isLight = g.polarity === "light";
  const target = isLight ? LIGHT_TARGET : DARK_TARGET;

  const text = ensureContrast(isLight ? LIGHT_INK : DARK_INK, bgs, 4.6, target);
  const text2 = ensureContrast(
    isLight ? LIGHT_TEXT_2 : DARK_TEXT_2,
    bgs,
    4.6,
    target,
  );
  const text3 = ensureContrast(
    isLight ? LIGHT_TEXT_3 : DARK_TEXT_3,
    bgs,
    4.6,
    target,
  );
  const accent = ensureContrast(
    isLight ? LIGHT_ACCENT : DARK_ACCENT,
    bgs,
    4.6,
    target,
  );

  return {
    polarity: g.polarity,
    themeColor: rgbToHex(g.top),
    vars: {
      "--bg-top": css(g.top),
      "--bg-mid": css(g.mid),
      "--bg-bottom": css(g.bottom),
      "--sky-now": css(skyRgbAt(minute, anchors)),
      "--text": css(text),
      "--text-2": css(text2),
      "--text-3": css(text3),
      "--light": css(text),
      "--sand-glow": css(accent),
    },
  };
}

/** Backwards-compatible wrapper returning the daily gradient and foreground CSS variables. */
export function skyBackgroundVars(
  minute: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
): Record<string, string> {
  return dayThemeVars(minute, anchors).vars;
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

/** Which part of the day the prayer-anchored cycle is in. */
export function skyPhase(
  minute: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
): SkyPhase {
  const m = mod(minute);
  const within = (from: number, to: number) => mod(m - from) < mod(to - from);
  if (within(anchors.fajr - 75, anchors.fajr + 95)) return "predawn";
  if (within(anchors.fajr + 95, anchors.dhuhr)) return "morning";
  if (within(anchors.dhuhr, anchors.maghrib - 60)) return "afternoon";
  if (within(anchors.maghrib - 60, anchors.maghrib + 50)) return "sunset";
  return "night";
}

/**
 * Concise, factual prayer-anchor subtitle for an open window (e.g., "After Fajr",
 * "Between Dhuhr & Asr", "Around Maghrib", "Before Fajr").
 */
export function prayerAnchorLabel(
  start: number,
  end: number,
  anchors: SkyAnchors = DEFAULT_ANCHORS,
): string {
  const prayers: { name: string; minute: number }[] = [
    { name: "Fajr", minute: anchors.fajr },
    { name: "Dhuhr", minute: anchors.dhuhr },
    { name: "Asr", minute: anchors.asr },
    { name: "Maghrib", minute: anchors.maghrib },
    { name: "Isha", minute: anchors.isha },
  ];

  const s = mod(start);
  const span = end > start ? end - start : end + DAY - start;
  const e = s + span;

  // Check if any prayer falls strictly inside the open window (handling midnight wrap)
  const inside = prayers.filter((p) => {
    const m = p.minute;
    return (m > s && m < e) || (m + DAY > s && m + DAY < e);
  });
  if (inside.length === 1) return `Around ${inside[0].name}`;
  if (inside.length > 1)
    return `${inside[0].name} to ${inside[inside.length - 1].name}`;

  // Otherwise locate the surrounding prayers (prev <= s < next)
  let prev = prayers[prayers.length - 1];
  let next = prayers[0];
  for (let i = 0; i < prayers.length; i++) {
    if (prayers[i].minute <= s) {
      prev = prayers[i];
      next = prayers[(i + 1) % prayers.length];
    }
  }

  const distFromPrev = mod(s - prev.minute);
  const distToNext = mod(next.minute - mod(e));

  // Overnight stretch between Isha and Fajr
  if (prev.name === "Isha" && next.name === "Fajr") {
    return s >= anchors.isha ? "After Isha" : "Before Fajr";
  }

  if (distFromPrev <= 25) return `After ${prev.name}`;
  if (distToNext <= 45) return `Before ${next.name}`;
  return `Between ${prev.name} & ${next.name}`;
}
