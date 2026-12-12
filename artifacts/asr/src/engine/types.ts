export type Category = "sleep" | "work" | "masjid" | "other";

export const DAY = 1440;
export const STEP = 15;

export type PrayerMethod =
  "ISNA" | "MWL" | "UmmAlQura" | "Karachi" | "Egyptian";
export type JuristicSchool = "standard" | "hanafi";

export interface UserLocation {
  label: string;
  lat: number;
  lng: number;
  /** Optional IANA timezone (e.g. "America/Chicago") for accurate local prayer times */
  tz?: string;
}

export interface Commitment {
  id: string;
  name: string;
  category: Category;
  /** minutes after midnight, 0..1439 */
  start: number;
  /** minutes after midnight, 0..1439. end <= start means the commitment crosses midnight */
  end: number;
  flexible: boolean;
  /** flexible only: earliest permitted start (minutes after midnight) */
  earliest?: number;
  /** flexible only: latest permitted finish (minutes after midnight) */
  latest?: number;
}

export interface Settings {
  sleepTargetMinutes: number;
  minWindowMinutes: number;
  ramadanDays: 29 | 30;
  location?: UserLocation;
  prayerMethod: PrayerMethod;
  juristicSchool: JuristicSchool;
}

/** Half-open interval [start, end) in minutes, 0 <= start < end <= 1440. */
export interface Interval {
  start: number;
  end: number;
}

export type SegmentKind = Category | "free" | "conflict";

export interface Segment {
  kind: SegmentKind;
  /** 0..1439 */
  start: number;
  /** start < end <= start + 1440; may exceed 1440 for a segment that wraps past midnight */
  end: number;
  duration: number;
  /** Stable ownership across splits, midnight and repeated activity names. */
  ids: string[];
  /** names of the commitments covering this segment */
  names: string[];
  /** categories covering this segment (more than one for a conflict) */
  categories: Category[];
}

export interface Window {
  start: number;
  end: number;
  duration: number;
  /** true when duration >= the minimum meaningful window */
  meaningful: boolean;
}

export interface Conflict {
  a: string;
  b: string;
  minutes: number;
}

export interface Timeline {
  segments: Segment[];
  windows: Window[];
  conflicts: Conflict[];
  occupiedMinutes: number;
  freeMinutes: number;
  meaningfulMinutes: number;
  longestMinutes: number;
  sleepMinutes: number;
}
