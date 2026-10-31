import type { SVGProps } from "react";

/** A small stroke icon set. 24px grid, inherits currentColor. */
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
  back: "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  x: "M6 6l12 12M18 6L6 18",
  copy: "M8 8h11v11H8zM5 16V5h11",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4",
  chat: "M4 5h16v11H9l-5 4zM8 10.5h.01M12 10.5h.01M16 10.5h.01",
  form: "M6 3h9l4 4v14H6zM15 3v4h4M10.5 11a1.8 1.8 0 113 1.4c-.6.4-1.2.8-1.2 1.6M12.2 17h.01",
  document: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6",
  mail: "M3 6h18v12H3zM3 6l9 7 9-7",
  chart: "M4 20V11M10 20V5M16 20v-7M2 20h20",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1",
  bell: "M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  calculator: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01",
  calendar: "M4 6h16v15H4zM4 10h16M9 3v4M15 3v4",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  send: "M4 12l16-8-6 16-3-7z",
  help: "M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 114 2c-.8.5-1.5 1-1.5 2M12 17h.01",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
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

/** Icons an agent may choose for a sub-step. Each names a path above. */
export const STEP_ICONS = [
  "chat", "form", "search", "document", "data", "mail", "quality", "people", "chart",
  "gear", "bell", "link", "upload", "lock", "calculator", "calendar", "edit", "send",
] as const satisfies readonly IconName[];
export type StepIcon = (typeof STEP_ICONS)[number];
