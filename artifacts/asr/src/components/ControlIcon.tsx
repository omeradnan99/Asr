import type { ReactNode } from "react";

export type ControlIconName =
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
