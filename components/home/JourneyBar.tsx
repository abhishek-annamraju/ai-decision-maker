"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";

export interface JourneyStop {
  id: string;
  label: string;
  done: boolean;
}

/**
 * Sticky progress for the home warm-up: where you are (scrollspy), what's done (✓), what's next.
 * The active stop is tracked with an IntersectionObserver and mirrored to aria-current; done and
 * current states differ in icon and weight, not just colour.
 */
export function JourneyBar({ stops, className }: { stops: JourneyStop[]; className?: string }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    for (const s of stops) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [stops]);

  const done = stops.filter((s) => s.done).length;

  return (
    <nav
      aria-label="Warm-up progress"
      className={clsx("sticky top-0 z-20 -mx-4 border-b border-border/70 bg-background/80 px-4 py-2 backdrop-blur-md", className)}
    >
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-xs font-semibold text-muted">
          Warm-up <span className="font-mono text-foreground">{Math.min(done, stops.length - 1)}/{stops.length - 1}</span>
        </span>
        <ol className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {stops.map((s, i) => {
            const isActive = active === s.id;
            return (
              <li key={s.id} className="shrink-0">
                <a
                  href={`#${s.id}`}
                  aria-current={isActive ? "true" : undefined}
                  className={clsx(
                    "flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors",
                    isActive ? "bg-surface font-semibold text-foreground ring-2 ring-inset ring-accent" : "text-muted hover:text-foreground",
                    s.done && !isActive && "text-success"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "grid size-5 place-items-center rounded-full border-2 text-[0.65rem] font-bold",
                      s.done ? "border-success bg-success text-surface" : "border-current"
                    )}
                  >
                    {s.done ? <Icon name="check" size={11} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={clsx(!isActive && "sr-only sm:not-sr-only")}>{s.label}</span>
                  {s.done && <span className="sr-only">(done)</span>}
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
