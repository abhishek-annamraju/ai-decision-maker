"use client";

import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";

export const STEPS = ["Your idea", "Sub-steps", "Questions", "Where AI fits", "Tech stack"] as const;

/**
 * Where the user is in the five steps: done steps are ticked and clickable, the current one is
 * highlighted, later ones are muted until reached.
 */
export function Stepper({ current, furthest, onGo }: { current: number; furthest: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Progress">
      <ol className="grid grid-cols-5 gap-1.5">
        {STEPS.map((label, i) => {
          const done = i < current || (i <= furthest && i !== current);
          const reachable = i > 0 && i <= furthest && i !== current;
          const body = (
            <>
              <span
                className={clsx(
                  "h-1.5 w-full rounded-full transition-colors",
                  i === current ? "bg-accent" : done ? "bg-accent/40" : "bg-foreground/15"
                )}
              />
              <span
                className={clsx(
                  "flex min-w-0 items-center gap-1 text-[0.7rem] font-semibold sm:text-xs",
                  i === current ? "text-foreground" : done ? "text-foreground/70" : "text-muted"
                )}
              >
                {done && <Icon name="check" size={11} strokeWidth={3} className="shrink-0 text-accent" />}
                <span className="truncate">
                  <span className="sm:hidden">{i + 1}. </span>
                  <span className={clsx(i !== current && "max-sm:sr-only")}>{label}</span>
                </span>
              </span>
            </>
          );
          return (
            <li key={label} className="min-w-0" aria-current={i === current ? "step" : undefined}>
              {reachable ? (
                <button type="button" onClick={() => onGo(i)} className="grid w-full grid-cols-[minmax(0,1fr)] gap-1.5 rounded-md text-left hover:opacity-80">
                  {body}
                </button>
              ) : (
                <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
