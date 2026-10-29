"use client";

import { useId, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { AskNexButton, AskNexPanel } from "@/components/flow/AskNex";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { ChatChange, DecisionFactor } from "@/lib/flow/schema";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/** The decision itself, made prominent: the level with its icon, and what it does in this step. */
const BADGE = {
  lg: { box: "gap-2.5 py-1.5 pl-1.5 pr-4 rounded-2xl", icon: "size-9 rounded-xl", glyph: 19, name: "text-base" },
  md: { box: "gap-2 py-1 pl-1 pr-3 rounded-xl", icon: "size-7 rounded-lg", glyph: 15, name: "text-sm" },
  sm: { box: "gap-2 py-1 pl-1 pr-3 rounded-xl", icon: "size-6 rounded-lg", glyph: 13, name: "text-xs" },
};

export function LevelBadge({ level, tag, size = "lg" }: { level: Level; tag?: string; size?: keyof typeof BADGE }) {
  const tone = LEVEL_CLASSES[level];
  const b = BADGE[size];
  return (
    <span className={clsx("inline-flex min-w-0 max-w-full items-center border-2", tone.border, tone.soft, b.box)}>
      <span aria-hidden="true" className={clsx("grid shrink-0 place-items-center text-white", tone.solid, b.icon)}>
        <Icon name={LEVELS[level].icon} size={b.glyph} strokeWidth={2.2} />
      </span>
      <span className="grid min-w-0 leading-tight">
        <span className={clsx("truncate font-bold", b.name)}>{LEVELS[level].name}</span>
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
  badge,
  chips,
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
  /** Replaces the level badge (the tech stack shows the tool instead). */
  badge?: ReactNode;
  /** Small tags under the line, such as the decision factors. */
  chips?: ReactNode;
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
          className="grid w-full gap-2.5 p-3 text-left transition hover:bg-surface-2/40"
        >
          <span className="flex items-start justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className={clsx("grid size-6 shrink-0 place-items-center rounded-full border-2 text-[0.7rem] font-bold", tone.border, tone.text)}>
                {n}
              </span>
              <span aria-hidden="true" className={clsx("grid size-8 shrink-0 place-items-center rounded-lg", tone.soft, tone.text)}>
                <Icon name={icon} size={16} />
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-muted">
              {open ? "Close" : "Details"}
              <Icon name="arrow" size={13} className={clsx("transition-transform", open ? "-rotate-90" : "rotate-90")} />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-snug">{title}</span>
            <span className={clsx("mt-0.5 block text-xs text-muted", !open && "line-clamp-2")}>{line}</span>
          </span>
          {chips}
          <span className="flex flex-wrap items-center justify-between gap-2">
            {badge ?? <LevelBadge level={level} tag={tag} size="md" />}
            {meta && <span className="font-mono text-sm font-semibold tabular-nums">{meta}</span>}
          </span>
          {changed && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
              <Icon name="edit" size={12} /> Changed: {changed}
            </span>
          )}
        </button>

        <div id={body} hidden={!open} className="border-t px-3 pb-3 pt-3 text-sm">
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

/** The tech stack's badge: the tool or model in use, which is the decision on that step. */
export function ToolBadge({ level, name, kind }: { level: Level; name: string; kind: string }) {
  const tone = LEVEL_CLASSES[level];
  return (
    <span className={clsx("inline-flex min-w-0 max-w-full items-center gap-2 rounded-xl border-2 py-1 pl-1 pr-3", tone.border, "bg-surface")}>
      <span aria-hidden="true" className={clsx("grid size-7 shrink-0 place-items-center rounded-lg text-white", tone.solid)}>
        <Icon name="chip" size={15} strokeWidth={2.2} />
      </span>
      <span className="grid min-w-0 leading-tight">
        <span className="truncate text-sm font-bold">{name}</span>
        <span className="truncate text-xs text-foreground/70">{kind}</span>
      </span>
    </span>
  );
}

/** The decision factors behind a level, as tags: from the user's answers or from the work itself. */
export function FactorTags({ factors, limit }: { factors: DecisionFactor[]; limit?: number }) {
  const shown = limit ? factors.slice(0, limit) : factors;
  if (!shown.length) return null;
  return (
    <span className="flex flex-wrap gap-1" aria-label="Decision factors">
      {shown.map((f) => (
        <span
          key={f.label}
          title={f.from === "answers" ? "From your answers" : "From the work itself"}
          className={clsx(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.7rem] font-medium",
            f.from === "answers" ? "border-accent/30 bg-accent-soft text-accent" : "border-border bg-surface-2 text-foreground/80"
          )}
        >
          <Icon name={f.from === "answers" ? "chat" : "gear"} size={10} />
          {f.label}
          <span className="sr-only">{f.from === "answers" ? " (from your answers)" : " (from the work)"}</span>
        </span>
      ))}
      {limit && factors.length > limit && <span className="text-[0.7rem] text-muted">+{factors.length - limit}</span>}
    </span>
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
