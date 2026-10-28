import type { SVGProps } from "react";

/** A small stroke icon set for levers and meters. 24px grid, inherits currentColor. */
const PATHS = {
  budget: "M3 7h15a3 3 0 013 3v7a3 3 0 01-3 3H6a3 3 0 01-3-3zM3 7l12-4v4M17 14h.01",
  risk: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z",
  speed: "M13 2L4 14h7l-1 8 9-12h-7z",
  trust: "M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z",
  value: "M3 17l6-6 4 4 8-8M15 7h6v6",
  data: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  cloud: "M7 19h10a4 4 0 00.5-8A6 6 0 006 10.5 4.3 4.3 0 007 19z",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z",
  chip: "M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
  quality: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6",
  churn: "M20 12a8 8 0 11-2.4-5.7M20 4v5h-5",
  people: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 6.5M18 14a6 6 0 013.5 6",
  coins: "M12 3v18M16.5 7H10a3 3 0 000 6h4a3 3 0 010 6H7",
  scale: "M12 4v16M7 20h10M5 8h14M5 8l-3 6a3 3 0 006 0zM19 8l-3 6a3 3 0 006 0zM12 4l-7 4M12 4l7 4",
  clipboard: "M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4",
  lock: "M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  box: "M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10",
  wrench: "M14.5 6.5a4 4 0 00-5.3 5.3L3 18l3 3 6.2-6.2a4 4 0 005.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z",
  check: "M5 12l4 4 10-10",
  redo: "M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5",
  arrow: "M5 12h14M13 6l6 6-6 6",
  idea: "M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0012 3z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Picks an icon for a card's lever from its wording, so new missions get icons without extra data. */
export function leverIcon(lever: string): IconName {
  const l = lever.toLowerCase();
  if (l.includes("data sensitivity")) return "data";
  if (l.includes("hosting")) return "cloud";
  if (l.includes("geopolitics") || l.includes("residency")) return "globe";
  if (l.includes("model size")) return "chip";
  if (l.includes("quality")) return "quality";
  if (l.includes("churn")) return "churn";
  if (l.includes("adoption") || l.includes("people")) return "people";
  if (l.includes("fairness")) return "scale";
  if (l.includes("compliance") || l.includes("audit")) return "clipboard";
  if (l.includes("consent") || l.includes("privacy")) return "lock";
  if (l.includes("build vs buy")) return "box";
  if (l.includes("change") || l.includes("maintenance")) return "wrench";
  if (l.includes("cost")) return "coins";
  return "quality";
}
