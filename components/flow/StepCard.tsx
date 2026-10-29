"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { AskNexButton, AskNexPanel } from "@/components/flow/AskNex";
import { Icon, type IconName } from "@/components/ui/Icon";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/**
 * One sub-step as a card on the journey line: its number, an icon, what it is, why it sits at its
 * level, and a right-hand panel (an example on the plan, the tool and cost on the tech stack). Every
 * card can open a short chat with Nex about it. Columns collapse with the card's own width.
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
  /** What the level does here, next to the level pill. */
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
        className={clsx("relative z-10 mt-4 grid size-8 place-items-center rounded-full border-2 bg-surface text-sm font-bold sm:size-9", tone.border, tone.text)}
      >
        {n}
      </span>
      <article className="@container card-shadow min-w-0 rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <div className="grid gap-3 @2xl:grid-cols-[3.25rem_minmax(0,1fr)_minmax(0,1fr)] @3xl:grid-cols-[3.25rem_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,12rem)]">
          <span aria-hidden="true" className={clsx("hidden size-13 place-items-center rounded-2xl @2xl:grid", tone.soft, tone.text)}>
            <Icon name={icon} size={26} />
          </span>

          <div className="min-w-0">
            <h3 className="flex items-start gap-2 text-base font-semibold leading-snug">
              <Icon name={icon} size={18} className={clsx("mt-0.5 shrink-0 @2xl:hidden", tone.text)} />
              <span className="sr-only">Step {n}: </span>
              {title}
            </h3>
            {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", tone.soft)}>
                <span className={clsx("size-2 rounded-full", tone.solid)} aria-hidden="true" />
                {LEVELS[level].name}
              </span>
              {tag && <span className="text-xs text-muted">{tag}</span>}
            </p>
            {children}
            <div className="mt-3">
              <AskNexButton open={open} onClick={() => setOpen((o) => !o)} controls={panel} />
            </div>
          </div>

          <div className="min-w-0 rounded-xl bg-surface-2/70 p-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Icon name={level === "none" || level === "automation" ? "check" : "idea"} size={15} className={tone.text} />
              {whyTitle}
            </p>
            <p className="mt-1 text-sm text-foreground/80">{why}</p>
          </div>

          <div className="min-w-0 @2xl:col-span-2 @2xl:col-start-2 @3xl:col-span-1 @3xl:col-start-auto">{aside}</div>
        </div>

        <AskNexPanel id={panel} open={open} {...ask} />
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
