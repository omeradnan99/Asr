import type { SegmentKind } from "./engine/types";

/**
 * Moonlit Desert Glass palette:
 * Subdued, smoky midnight tones for occupied commitments;
 * luminous champagne-silver light for available personal time.
 */
export const KIND_COLOR: Record<SegmentKind, string> = {
  sleep: "#4A618A",    // muted Moon Blue
  work: "#2C3752",     // Deep Indigo slate
  masjid: "#355B67",   // Dusk Teal
  other: "#766959",    // muted Desert Stone
  free: "#E7DFD1",     // luminous champagne-silver moonlight
  conflict: "url(#hatch)",
};

export const KIND_SWATCH: Record<SegmentKind, string> = {
  ...KIND_COLOR,
  sleep: "#6C86B7",
  work: "#4E5D7E",
  masjid: "#3F6D7B",
  other: "#8A7B67",
  free: "#E7EAF2",
  conflict: "#C8B79A",
};
