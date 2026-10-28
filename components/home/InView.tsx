import { clsx } from "clsx";
import type { ReactNode } from "react";

/**
 * Brings a section in as it scrolls into view: a short rise and fade tied to the scroll position
 * (CSS scroll-driven animation, see .reveal-on-scroll in globals.css). Content is never hidden in the
 * server HTML, so browsers without scroll timelines, or with reduced motion, simply show it static.
 */
export function InView({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("reveal-on-scroll", className)}>{children}</div>;
}
