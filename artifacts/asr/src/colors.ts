import type { SegmentKind } from "./engine/types";

export const KIND_COLOR: Record<SegmentKind, string> = {
  sleep: "#7C8C9B",
  work: "#62645E",
  masjid: "#788477",
  other: "#A49D90",
  free: "#E8D2A5",
  conflict: "url(#hatch)",
};

export const KIND_SWATCH: Record<SegmentKind, string> = {
  ...KIND_COLOR,
  conflict: "#302A21",
};
