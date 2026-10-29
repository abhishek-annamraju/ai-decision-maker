"use client";

import type { ReactNode } from "react";
import { clsx } from "clsx";
import { Nex } from "@/components/nex/Nex";
import { Icon } from "@/components/ui/Icon";
import { STEPS } from "@/components/flow/Stepper";
import type { NexEmotion } from "@/lib/nex";

/**
 * The mission card beside every step: what the idea is, Nex's one-line take, and the journey as a
 * vertical list (done steps ticked and clickable, the current one highlighted). Extra content for the
 * step (for example question progress) goes underneath. On phones only the title strip shows; the
 * stepper above covers the journey.
 */
export function Mission({
  title,
  idea,
  line,
  emotion = "search",
  current,
  furthest,
  onGo,
  children,
}: {
  title: string;
  idea: string;
  line?: string;
  emotion?: NexEmotion;
  current: number;
  furthest: number;
  onGo: (i: number) => void;
  children?: ReactNode;
}) {
  return (
    <aside aria-label="Your mission" className="grid min-w-0 gap-3 lg:sticky lg:top-4">
      <div className="card-shadow relative overflow-hidden rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1" />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your mission</p>
            <p className="mt-1 text-balance font-display text-xl font-semibold leading-tight">{title}</p>
          </div>
          <Nex emotion={emotion} size={72} className="-mr-1 -mt-1" />
        </div>
        <p className="mt-2 text-sm text-muted">{idea}</p>
        {line && (
          <p className="mt-3 rounded-xl rounded-tl-md border border-accent/25 bg-accent-soft px-3 py-2 text-sm">
            <span className="sr-only">Nex says: </span>
            {line}
          </p>
        )}

        <ol aria-label="Journey" className="mt-4 hidden gap-1 lg:grid">
          {STEPS.map((label, i) => {
            const now = i === current;
            const done = !now && (i < current || i <= furthest);
            const reachable = i > 0 && i <= furthest && !now;
            const row = (
              <>
                <span
                  className={clsx(
                    "grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold",
                    now && "border-accent bg-accent text-accent-contrast",
                    done && "border-accent/50 bg-surface text-accent",
                    !now && !done && "border-border bg-surface text-muted"
                  )}
                >
                  {done ? <Icon name="check" size={12} strokeWidth={3} /> : i + 1}
                </span>
                <span className={clsx("text-sm", now ? "font-semibold text-accent" : done ? "text-foreground/80" : "text-muted")}>{label}</span>
              </>
            );
            return (
              <li key={label} aria-current={now ? "step" : undefined}>
                {reachable ? (
                  <button type="button" onClick={() => onGo(i)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-surface-2">
                    {row}
                  </button>
                ) : (
                  <div className={clsx("flex items-center gap-3 rounded-xl px-2 py-1.5", now && "bg-accent-soft")}>{row}</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {children}
    </aside>
  );
}
