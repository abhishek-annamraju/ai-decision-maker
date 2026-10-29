"use client";

import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";

export const STEPS = ["Your idea", "Sub-steps", "Questions", "Where AI fits", "Tech stack", "Report"] as const;

/**
 * Where the user is in the six steps, as numbered stops on a line: done stops are ticked and
 * clickable, the current one is filled, later ones stay muted until reached.
 */
export function Stepper({ current, furthest, onGo }: { current: number; furthest: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Progress" className="no-print">
      <ol className="grid grid-cols-6">
        {STEPS.map((label, i) => {
          const now = i === current;
          const done = !now && (i < current || i <= furthest);
          const reachable = i > 0 && i <= furthest && !now;
          const body = (
            <>
              <span
                className={clsx(
                  "relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-bold transition-colors",
                  now && "border-accent bg-accent text-accent-contrast ring-4 ring-accent/20",
                  done && "border-accent bg-surface text-accent group-hover:bg-accent-soft",
                  !now && !done && "border-border bg-surface text-muted"
                )}
              >
                {done ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}
              </span>
              <span
                className={clsx(
                  "mt-1.5 block max-w-full truncate px-1 text-center text-[0.7rem] font-semibold sm:text-xs",
                  now ? "text-foreground" : done ? "text-foreground/75" : "text-muted",
                  !now && "max-sm:sr-only"
                )}
              >
                {label}
              </span>
            </>
          );
          return (
            <li key={label} className="relative flex min-w-0 flex-col items-center" aria-current={now ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={clsx("absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2", i <= Math.max(current, furthest) ? "bg-accent/60" : "bg-border")}
                />
              )}
              {reachable ? (
                <button type="button" onClick={() => onGo(i)} className="group flex min-w-0 max-w-full flex-col items-center rounded-md">
                  {body}
                </button>
              ) : (
                <div className="flex min-w-0 max-w-full flex-col items-center">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
