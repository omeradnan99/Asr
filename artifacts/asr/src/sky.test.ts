import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ANCHORS,
  SKY,
  anchorsFor,
  anchorsFromPrayers,
  dayGradientAt,
  dayThemeVars,
  prayerAnchorLabel,
  skyBackgroundVars,
  skyColorAt,
  skyGradientCss,
  skyGradientStops,
  skyPhase,
  type SkyAnchors,
} from "./sky";
import { calculatePrayerTimes } from "./engine/prayers";
import { defaultState } from "./store";
import type { Commitment, Settings } from "./engine/types";

const hm = (h: number, m = 0) => h * 60 + m;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function parseRgb(color: string): [number, number, number] {
  const match = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(color);
  assert.ok(match, `Expected rgb(...) colour, got: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function rgbCss(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

/** WCAG 2.1 relative luminance for an sRGB triplet (0..255). */
function relativeLuminance([r, g, b]: [number, number, number]): number {
  const linear = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2.1 contrast ratio between two sRGB colours. */
function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const prayerCommitment = (name: string, start: number): Commitment => ({
  id: name.toLowerCase(),
  name,
  category: "masjid",
  start,
  end: (start + 15) % 1440,
  flexible: false,
});

test("skyColorAt wraps seamlessly around midnight", () => {
  assert.equal(skyColorAt(0), skyColorAt(1440));
  assert.equal(skyColorAt(0), skyColorAt(2880));
  assert.equal(skyColorAt(-60), skyColorAt(1380));
  assert.equal(skyColorAt(-1440), skyColorAt(0));
  assert.equal(skyColorAt(hm(25, 30)), skyColorAt(hm(1, 30)));

  // Continuous transition across 23:59 -> 00:00 -> 00:01 (no abrupt jump at midnight)
  const before = parseRgb(skyColorAt(1439));
  const at = parseRgb(skyColorAt(0));
  const after = parseRgb(skyColorAt(1));
  for (let ch = 0; ch < 3; ch++) {
    assert.ok(Math.abs(at[ch] - before[ch]) <= 2, "channel stays smooth into midnight");
    assert.ok(Math.abs(after[ch] - at[ch]) <= 2, "channel stays smooth after midnight");
  }
});

test("skyColorAt turns at Fajr dawn, Maghrib amber, and Isha night", () => {
  const a = DEFAULT_ANCHORS;

  // Dawn sequence anchored to Fajr
  assert.equal(skyColorAt(a.fajr, a), rgbCss(SKY.firstLight));
  assert.equal(skyColorAt(a.fajr + 50, a), rgbCss(SKY.dawnRose));
  assert.equal(skyColorAt(a.fajr + 95, a), rgbCss(SKY.sunrise));
  const [dawnR, dawnG, dawnB] = parseRgb(skyColorAt(a.fajr + 70, a));
  assert.ok(dawnR > dawnG && dawnR > dawnB, "dawn after Fajr has warm rose/amber tones");

  // Warm amber sunset anchored to Maghrib
  assert.equal(skyColorAt(a.maghrib - 55, a), rgbCss(SKY.gold));
  assert.equal(skyColorAt(a.maghrib, a), rgbCss(SKY.sunset));
  const [sunsetR, sunsetG, sunsetB] = parseRgb(skyColorAt(a.maghrib, a));
  assert.ok(sunsetR > sunsetG && sunsetG > sunsetB, "Maghrib is warm amber");

  // Deep indigo night anchored to Isha
  assert.equal(skyColorAt(a.isha, a), rgbCss(SKY.nightfall));
  assert.equal(skyColorAt(a.isha + 70, a), rgbCss(SKY.night));
  const [nightR, nightG, nightB] = parseRgb(skyColorAt(a.isha + 90, a));
  assert.ok(nightB > nightG && nightG > nightR, "night after Isha is cool indigo");
  assert.ok(relativeLuminance([nightR, nightG, nightB]) < 0.03, "night after Isha is dark");

  // Shifting anchors shifts where the sky turns
  const shifted: SkyAnchors = {
    fajr: hm(4, 0),
    dhuhr: hm(13, 0),
    asr: hm(17, 15),
    maghrib: hm(20, 30),
    isha: hm(22, 0),
  };
  assert.equal(skyColorAt(shifted.fajr + 50, shifted), rgbCss(SKY.dawnRose));
  assert.equal(skyColorAt(shifted.maghrib, shifted), rgbCss(SKY.sunset));
  assert.equal(skyColorAt(shifted.isha + 70, shifted), rgbCss(SKY.night));
});

test("anchorsFor prefers location, then chronological schedule prayers, then clock defaults", () => {
  const baseSettings: Settings = {
    ...defaultState().settings,
    location: undefined,
    prayerMethod: "ISNA",
    juristicSchool: "standard",
  };

  // 1. Clock-hour fallback when no location and no prayer commitments
  assert.deepEqual(anchorsFor(baseSettings, []), DEFAULT_ANCHORS);

  // 2. Schedule fallback when prayer commitments are present in chronological order
  const schedulePrayers: Commitment[] = [
    prayerCommitment("Fajr", hm(4, 45)),
    prayerCommitment("Dhuhr", hm(12, 30)),
    prayerCommitment("Asr", hm(16, 15)),
    prayerCommitment("Maghrib", hm(19, 10)),
    prayerCommitment("Isha", hm(20, 45)),
  ];
  assert.deepEqual(anchorsFor(baseSettings, schedulePrayers), {
    fajr: hm(4, 45),
    dhuhr: hm(12, 30),
    asr: hm(16, 15),
    maghrib: hm(19, 10),
    isha: hm(20, 45),
  });

  // Partial schedule fills missing prayers from DEFAULT_ANCHORS if still chronological
  assert.deepEqual(anchorsFor(baseSettings, [prayerCommitment("Maghrib", hm(19, 0))]), {
    ...DEFAULT_ANCHORS,
    maghrib: hm(19, 0),
  });

  // Out-of-order schedule prayers fall back cleanly to DEFAULT_ANCHORS
  const outOfOrder: Commitment[] = [
    prayerCommitment("Fajr", hm(14, 0)),
    prayerCommitment("Dhuhr", hm(12, 0)),
  ];
  assert.deepEqual(anchorsFor(baseSettings, outOfOrder), DEFAULT_ANCHORS);

  // 3. Location takes precedence over schedule commitments
  const withLocation: Settings = {
    ...baseSettings,
    location: { label: "Chicago", lat: 41.8781, lng: -87.6298, tz: "America/Chicago" },
  };
  const expected = anchorsFromPrayers(
    calculatePrayerTimes({
      lat: 41.8781,
      lng: -87.6298,
      tz: "America/Chicago",
      method: withLocation.prayerMethod,
      school: withLocation.juristicSchool,
    }),
  );
  const fromLocation = anchorsFor(withLocation, schedulePrayers);
  assert.deepEqual(fromLocation, expected);
  assert.ok(
    fromLocation.fajr < fromLocation.dhuhr &&
      fromLocation.dhuhr < fromLocation.asr &&
      fromLocation.asr < fromLocation.maghrib &&
      fromLocation.maghrib < fromLocation.isha,
  );
});

test("skyPhase tracks all five phases and wraps at midnight", () => {
  const a = DEFAULT_ANCHORS;

  // Exact boundaries for default anchors
  assert.equal(skyPhase(a.fajr - 76, a), "night");
  assert.equal(skyPhase(a.fajr - 75, a), "predawn");
  assert.equal(skyPhase(a.fajr, a), "predawn");
  assert.equal(skyPhase(a.fajr + 94, a), "predawn");
  assert.equal(skyPhase(a.fajr + 95, a), "morning");
  assert.equal(skyPhase(a.dhuhr - 1, a), "morning");
  assert.equal(skyPhase(a.dhuhr, a), "afternoon");
  assert.equal(skyPhase(a.maghrib - 61, a), "afternoon");
  assert.equal(skyPhase(a.maghrib - 60, a), "sunset");
  assert.equal(skyPhase(a.maghrib, a), "sunset");
  assert.equal(skyPhase(a.maghrib + 49, a), "sunset");
  assert.equal(skyPhase(a.maghrib + 50, a), "night");
  assert.equal(skyPhase(a.isha, a), "night");

  // Midnight wrap-around for out-of-range minutes
  assert.equal(skyPhase(-120, a), skyPhase(1320, a));
  assert.equal(skyPhase(1440 + a.dhuhr, a), "afternoon");

  // High-latitude summer where Fajr - 75 wraps before midnight
  const earlyFajr: SkyAnchors = {
    fajr: hm(0, 45),
    dhuhr: hm(13, 0),
    asr: hm(17, 30),
    maghrib: hm(21, 30),
    isha: hm(23, 0),
  };
  assert.equal(skyPhase(hm(23, 30), earlyFajr), "predawn");
  assert.equal(skyPhase(hm(0, 15), earlyFajr), "predawn");
  assert.equal(skyPhase(hm(23, 29), earlyFajr), "night");
});

test("dayGradientAt shifts smoothly from warm vanilla morning to soft charcoal night with midnight continuity", () => {
  const morning = dayGradientAt(hm(7, 0));
  const midday = dayGradientAt(hm(12, 0));
  const afternoon = dayGradientAt(hm(17, 0));
  const evening = dayGradientAt(hm(20, 0));
  const night = dayGradientAt(hm(23, 0));

  assert.equal(morning.polarity, "light");
  assert.equal(midday.polarity, "light");
  assert.equal(afternoon.polarity, "light");
  assert.equal(evening.polarity, "dark");
  assert.equal(night.polarity, "dark");

  // Luminance descends monotonically from morning vanilla through midday stone, afternoon taupe, evening slate, to night charcoal
  const lum = (g: ReturnType<typeof dayGradientAt>) => relativeLuminance(g.mid);
  assert.ok(lum(morning) > 0.8, "morning is bright warm vanilla");
  assert.ok(lum(morning) > lum(midday), "midday is calmer than morning");
  assert.ok(lum(midday) > lum(afternoon), "afternoon taupe is deeper than midday stone");
  assert.ok(lum(afternoon) > lum(evening), "evening slate is darker than afternoon taupe");
  assert.ok(lum(evening) > lum(night), "night charcoal is darker than evening slate");
  assert.ok(lum(night) > 0.015 && lum(night) < 0.05, "night is soft charcoal, not pure black");

  // Warm vanilla morning has red > green > blue
  assert.ok(morning.top[0] > morning.top[1] && morning.top[1] > morning.top[2]);

  // Seamless midnight continuity and wrap-around
  assert.deepEqual(dayGradientAt(0), dayGradientAt(1440));
  assert.deepEqual(dayGradientAt(-60), dayGradientAt(1380));
  const before = dayGradientAt(1439);
  const at = dayGradientAt(0);
  const after = dayGradientAt(1);
  for (let ch = 0; ch < 3; ch++) {
    assert.ok(Math.abs(at.top[ch] - before.top[ch]) <= 1);
    assert.ok(Math.abs(after.top[ch] - at.top[ch]) <= 1);
    assert.ok(Math.abs(at.bottom[ch] - before.bottom[ch]) <= 1);
    assert.ok(Math.abs(after.bottom[ch] - at.bottom[ch]) <= 1);
  }
});

test("dayThemeVars maintains at least 4.5:1 WCAG contrast across all 24 hours (including polarity transitions)", () => {
  const bgTokens = ["--bg-top", "--bg-mid", "--bg-bottom"] as const;
  const textTokens = ["--text", "--text-2", "--text-3", "--light", "--sand-glow"] as const;

  for (let minute = 0; minute < 1440; minute += 5) {
    const { vars } = dayThemeVars(minute, DEFAULT_ANCHORS);
    for (const bgToken of bgTokens) {
      const bg = parseRgb(vars[bgToken]);
      for (const textToken of textTokens) {
        const fg = parseRgb(vars[textToken]);
        const ratio = contrastRatio(fg, bg);
        assert.ok(
          ratio >= 4.5,
          `Contrast ${ratio.toFixed(2)}:1 < 4.5:1 for ${textToken} on ${bgToken} at minute ${minute}`,
        );
      }
    }
  }

  // Backwards-compatible skyBackgroundVars matches dayThemeVars
  assert.deepEqual(skyBackgroundVars(hm(9, 0), DEFAULT_ANCHORS), dayThemeVars(hm(9, 0), DEFAULT_ANCHORS).vars);
});

test("skyGradientStops and skyGradientCss produce valid midnight-wrapped gradients", () => {
  const stops = skyGradientStops(DEFAULT_ANCHORS, 24);
  assert.equal(stops.length, 25);
  assert.equal(stops[0].offset, 0);
  assert.equal(stops[24].offset, 1);
  assert.equal(stops[0].color, stops[24].color);

  const overnight = skyGradientCss(hm(22), hm(6), DEFAULT_ANCHORS, "90deg");
  assert.ok(overnight.startsWith("linear-gradient(90deg, rgb("));
  assert.ok(overnight.includes(skyColorAt(hm(22))));
  assert.ok(overnight.includes(skyColorAt(hm(6))));
});

test("prayerAnchorLabel describes open windows relative to prayer anchors", () => {
  const a = DEFAULT_ANCHORS; // Fajr 5:15, Dhuhr 12:45, Asr 16:30, Maghrib 18:15, Isha 20:15
  assert.equal(prayerAnchorLabel(hm(5, 15), hm(8, 30), a), "After Fajr");
  assert.equal(prayerAnchorLabel(hm(5, 30), hm(8, 30), a), "After Fajr");
  assert.equal(prayerAnchorLabel(hm(12, 45), hm(14, 0), a), "After Dhuhr");
  assert.equal(prayerAnchorLabel(hm(14, 0), hm(15, 30), a), "Between Dhuhr & Asr");
  assert.equal(prayerAnchorLabel(hm(16, 0), hm(17, 0), a), "Around Asr");
  assert.equal(prayerAnchorLabel(hm(17, 45), hm(18, 15), a), "Before Maghrib");
  assert.equal(prayerAnchorLabel(hm(17, 45), hm(18, 30), a), "Around Maghrib");
  assert.equal(prayerAnchorLabel(hm(19, 15), hm(20, 30), a), "Around Isha");
  assert.equal(prayerAnchorLabel(hm(21, 45), hm(22, 30), a), "After Isha");
  assert.equal(prayerAnchorLabel(hm(3, 30), hm(4, 30), a), "Before Fajr");
});
