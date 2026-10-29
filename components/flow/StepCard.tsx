"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { AskNexButton, AskNexPanel } from "@/components/flow/AskNex";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/** The decision itself, made prominent: the level with its icon, and what it does in this step. */
export function LevelBadge({ level, tag }: { level: Level; tag?: string }) {
  const tone = LEVEL_CLASSES[level];
  return (
    <span className={clsx("inline-flex shrink-0 items-center gap-2.5 rounded-2xl border-2 py-1.5 pl-1.5 pr-4", tone.border, tone.soft)}>
      <span aria-hidden="true" className={clsx("grid size-9 place-items-center rounded-xl text-white", tone.solid)}>
        <Icon name={LEVELS[level].icon} size={19} strokeWidth={2.2} />
      </span>
      <span className="grid leading-tight">
        <span className="text-base font-bold">{LEVELS[level].name}</span>
        <span className="text-xs text-foreground/70">{tag || LEVELS[level].does}</span>
      </span>
    </span>
  );
}

/**
 * One sub-step as a card on the journey line. The header names the step and, prominently, its level;
 * below sit why it sits at that level and a side panel (an example on the plan, the tool and cost on
 * the tech stack). Every card can open a short chat with Nex about it. Columns collapse
 * with the card's own width.
 */
export function StepCard({
  n,
  level,
  icon,
  title,
  detail,
  tag,
  children,
  whyTitle,
  why,
  aside,
  ask,
}: {
  n: number;
  level: Level;
  icon: IconName;
  title: string;
  detail?: string;
  /** What the level does here, in the badge. */
  tag?: string;
  /** Extra lines under the title (person checks, runs on, when). */
  children?: ReactNode;
  whyTitle: string;
  why: string;
  aside: ReactNode;
  ask: { idea: string; title: string; context: string; starters: string[] };
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const tone = LEVEL_CLASSES[level];

  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2.5 sm:grid-cols-[2.25rem_minmax(0,1fr)] sm:gap-3">
      <span
        aria-hidden="true"
        className={clsx("relative z-10 mt-5 grid size-8 place-items-center rounded-full border-2 bg-surface text-sm font-bold sm:size-9", tone.border, tone.text)}
      >
        {n}
      </span>
      <article className={clsx("@container card-shadow min-w-0 overflow-hidden rounded-2xl border bg-surface/95 backdrop-blur")}>
        <span aria-hidden="true" className={clsx("block h-1.5", tone.solid)} />
        <div className="p-3.5">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span aria-hidden="true" className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", tone.soft, tone.text)}>
                <Icon name={icon} size={20} />
              </span>
              <div className="flex min-w-0 flex-col items-start gap-1.5">
                <h3 className="text-base font-semibold leading-snug">
                  <span className="sr-only">Step {n}: </span>
                  {title}
                </h3>
                {detail && <p className="-mt-1 text-sm text-muted">{detail}</p>}
                {children}
              </div>
            </div>
            <LevelBadge level={level} tag={tag} />
          </header>

          <div className="mt-2.5 grid gap-2.5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
            <div className="min-w-0 rounded-xl bg-surface-2/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <Icon name={level === "none" || level === "automation" ? "check" : "idea"} size={15} className={tone.text} />
                  {whyTitle}
                </p>
                <AskNexButton open={open} onClick={() => setOpen((o) => !o)} controls={panel} />
              </div>
              <p className="mt-1 text-sm text-foreground/80">{why}</p>
            </div>
            <div className="min-w-0">{aside}</div>
          </div>

          <AskNexPanel id={panel} open={open} {...ask} />
        </div>
      </article>
    </li>
  );
}

/** The journey line the step cards hang on. */
export function StepList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol aria-label={label} className="relative grid gap-3">
      <span aria-hidden="true" className="absolute bottom-6 left-4 top-6 w-0.5 bg-border sm:left-[1.125rem]" />
      {children}
    </ol>
  );
}
