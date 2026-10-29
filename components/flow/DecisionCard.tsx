"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { AskNexButton, AskNexPanel } from "@/components/flow/AskNex";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { ChatChange } from "@/lib/flow/schema";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/** The decision itself, made prominent: the level with its icon, and what it does in this step. */
export function LevelBadge({ level, tag, size = "lg" }: { level: Level; tag?: string; size?: "lg" | "sm" }) {
  const tone = LEVEL_CLASSES[level];
  return (
    <span className={clsx("inline-flex min-w-0 max-w-full items-center rounded-2xl border-2", tone.border, tone.soft, size === "lg" ? "gap-2.5 py-1.5 pl-1.5 pr-4" : "gap-2 py-1 pl-1 pr-3")}>
      <span aria-hidden="true" className={clsx("grid shrink-0 place-items-center rounded-xl text-white", tone.solid, size === "lg" ? "size-9" : "size-7")}>
        <Icon name={LEVELS[level].icon} size={size === "lg" ? 19 : 15} strokeWidth={2.2} />
      </span>
      <span className="grid min-w-0 leading-tight">
        <span className={clsx("truncate font-bold", size === "lg" ? "text-base" : "text-sm")}>{LEVELS[level].name}</span>
        {tag && <span className="truncate text-xs text-foreground/70">{tag}</span>}
      </span>
    </span>
  );
}

/**
 * One sub-step's decision as a card in a grid. Closed, it shows the step, its level (large) and one
 * line (the example, or the tool and its cost). Open, it spans the whole row and shows the details,
 * the options to choose from, and a chat with Nex that can propose a change.
 */
export function DecisionCard({
  n,
  level,
  icon,
  title,
  line,
  meta,
  tag,
  changed,
  open,
  onToggle,
  children,
  ask,
}: {
  n: number;
  level: Level;
  icon: IconName;
  title: string;
  /** One line under the title when closed. */
  line: string;
  /** A short figure on the right of the closed card, such as the monthly cost. */
  meta?: string;
  tag?: string;
  /** Set when the user changed this card away from Nex's recommendation. */
  changed?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  ask: { idea: string; title: string; mode: "plan" | "stack"; context: string; starters: string[]; onApply: (change: ChatChange) => void };
}) {
  const [chat, setChat] = useState(false);
  const panel = useId();
  const body = useId();
  const tone = LEVEL_CLASSES[level];

  return (
    <li className={clsx("min-w-0", open && "col-span-full")}>
      <article className={clsx("card-shadow h-full overflow-hidden rounded-2xl border bg-surface/95 backdrop-blur transition-shadow", open && "ring-2 ring-accent/40")}>
        <span aria-hidden="true" className={clsx("block h-1.5", tone.solid)} />
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={body}
          className="grid w-full gap-3 p-3.5 text-left transition hover:bg-surface-2/40"
        >
          <span className="flex items-start justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className={clsx("grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold", tone.border, tone.text)}>
                {n}
              </span>
              <span aria-hidden="true" className={clsx("grid size-9 shrink-0 place-items-center rounded-xl", tone.soft, tone.text)}>
                <Icon name={icon} size={18} />
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-muted">
              {open ? "Close" : "Details"}
              <Icon name="arrow" size={13} className={clsx("transition-transform", open ? "-rotate-90" : "rotate-90")} />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block text-base font-semibold leading-snug">{title}</span>
            <span className={clsx("mt-0.5 block text-sm text-muted", !open && "line-clamp-2")}>{line}</span>
          </span>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <LevelBadge level={level} tag={tag} />
            {meta && <span className="font-mono text-sm font-semibold tabular-nums">{meta}</span>}
          </span>
          {changed && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
              <Icon name="edit" size={12} /> Changed: {changed}
            </span>
          )}
        </button>

        <div id={body} hidden={!open} className="border-t px-3.5 pb-3.5 pt-3">
          {children}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <AskNexButton open={chat} onClick={() => setChat((c) => !c)} controls={panel} />
            <span className="text-xs text-muted">Ask why, or ask Nex to change it.</span>
          </div>
          <AskNexPanel id={panel} open={chat} {...ask} />
        </div>
      </article>
    </li>
  );
}

/** The grid of decision cards. An open card takes the full row. */
export function DecisionGrid({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol aria-label={label} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {children}
    </ol>
  );
}

/** A "Why?" panel inside an open card. */
export function WhyPanel({ level, title, children }: { level: Level; title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/70 p-3">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Icon name={level === "none" || level === "automation" ? "check" : "idea"} size={15} className={LEVEL_CLASSES[level].text} />
        {title}
      </p>
      <div className="mt-1 text-sm text-foreground/80">{children}</div>
    </div>
  );
}
