import type { ReactNode } from "react";

export type ControlIconName =
  | "mark"
  | "arrow"
  | "locate"
  | "moon"
  | "sun"
  | "dawn"
  | "afternoon"
  | "check"
  | "replay"
  | "chevron"
  | "dial"
  | "notebook"
  | "sliders"
  | "location"
  | "sunrise"
  | "work"
  | "sunset"
  | "bed";

// A small, offline SVG family with the same proportions and stroke throughout.
const artwork: Record<ControlIconName, ReactNode> = {
  mark: (
    <>
      <circle cx="12" cy="12" r="10.5" />
      <path d="M2.3 16h19.4M5.8 16a6.2 6.2 0 0 1 12.4 0M12 5v1.7M5.5 8l1.2 1.2M18.5 8l-1.2 1.2" />
    </>
  ),
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  locate: <path d="M3 10 21 3l-7 18-2.5-8.5Z" />,
  moon: <path d="M20.7 14a9 9 0 0 1-10.8-11A9.2 9.2 0 1 0 20.7 14Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </>
  ),
  dawn: (
    <path d="M2 16h20M7 20h10M6 16a6 6 0 0 1 12 0M12 4v2M4 8l1.6 1.6M20 8l-1.6 1.6" />
  ),
  afternoon: (
    <path d="M3 19h18M7 15a5 5 0 1 1 10 0M12 2v2M4 5l1.6 1.6M20 5l-1.6 1.6M2 12h2m16 0h2" />
  ),
  replay: <path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" />,
  check: <path d="m4 12 5 5L20 6" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  dial: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 6.5V12l3.5 2M12 3.5V5M20.5 12H19M12 20.5V19M3.5 12H5" />
    </>
  ),
  notebook: (
    <>
      <path d="M12 6.5C9.5 4.5 6 4 3 5v14c3-1 6.5-.5 9 1.5 2.5-2 6-2.5 9-1.5V5c-3-1-6.5-.5-9 1.5Z" />
      <path d="M12 6.5v14M6 9c1.1 0 2.1.2 3 .6M15 9.6c.9-.4 1.9-.6 3-.6" />
    </>
  ),
  sliders: (
    <>
      <path d="M5 3v4m0 4v10M12 3v10m0 4v4M19 3v4m0 4v10" />
      <circle cx="5" cy="9" r="2" />
      <circle cx="12" cy="15" r="2" />
      <circle cx="19" cy="9" r="2" />
    </>
  ),
  location: (
    <>
      <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  sunrise: (
    <>
      <path d="M3 19h18M6 16a6 6 0 0 1 12 0M12 3v5M9.5 5.5 12 3l2.5 2.5M3 11l2 1M21 11l-2 1" />
    </>
  ),
  work: (
    <>
      <rect x="3" y="7" width="18" height="14" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12.5c5.5 3 12.5 3 18 0M12 12v4" />
    </>
  ),
  sunset: (
    <>
      <path d="M3 19h18M6 16a6 6 0 0 1 12 0M12 3v5M9.5 5.5 12 8l2.5-2.5M3 11l2 1M21 11l-2 1" />
    </>
  ),
  bed: (
    <>
      <path d="M3 21v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 18h18M5 12V5h14v7M8 12V9h8v3M12 9v3" />
    </>
  ),
};

export function ControlIcon({ name }: { name: ControlIconName }) {
  return (
    <svg
      className="control-icon"
      data-icon={name}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {artwork[name]}
    </svg>
  );
}
