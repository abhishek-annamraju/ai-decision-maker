"use client";

import { useMemo, useState } from "react";
import { clsx } from "clsx";
import { motion, useReducedMotion } from "framer-motion";
import { Icon } from "@/components/ui/Icon";
import { Section } from "@/components/report/Section";
import { factorTiles, groupTiles, type FactorTile } from "@/lib/flow/factors";
import { FACTORS, GROUP_NAMES } from "@/lib/flow/questions";
import type { PlanResult } from "@/lib/flow/schema";
import { squarify, type Rect } from "@/lib/flow/treemap";

const WEIGHT = {
  3: { label: "Decisive", tile: "bg-heat-3 text-white", sub: "text-white/85", swatch: "bg-heat-3" },
  2: { label: "Shaped it", tile: "bg-heat-2 text-foreground", sub: "text-foreground/75", swatch: "bg-heat-2" },
  1: { label: "Checked", tile: "bg-heat-1 text-foreground", sub: "text-foreground/70", swatch: "bg-heat-1 ring-1 ring-border" },
} as const;

/** The treemap's own proportions (width 100); the box on screen keeps the same aspect ratio. */
const W = 100;
const H = 46;

function layout(tiles: FactorTile[]): { tile: FactorTile; rect: Rect }[] {
  const groups = groupTiles(tiles);
  const boxes = squarify(
    groups.map((g) => g.value),
    { x: 0, y: 0, w: W, h: H }
  );
  return groups.flatMap((g, i) => {
    const inner = squarify(
      g.tiles.map((t) => t.value),
      boxes[i]
    );
    return g.tiles.map((tile, k) => ({ tile, rect: inner[k] }));
  });
}

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

/**
 * "What shaped this plan": every decision factor Nex weighed, as a treemap. Area is how much a factor
 * shaped the plan (Nex's rating, plus the steps it settled), shade is the rating, and each tile says
 * whether it came from the user's answers or was inferred. Selecting a tile shows where it acted. On
 * narrow screens the same factors are a ranked list, which is easier to tap and read.
 */
export function FactorMap({ plan, steps }: { plan: Pick<PlanResult, "steps" | "factors">; steps: { name: string }[] }) {
  const tiles = useMemo(() => factorTiles(plan), [plan]);
  const placed = useMemo(() => layout(tiles), [tiles]);
  const [at, setAt] = useState(tiles[0]?.lever);
  const reduce = useReducedMotion();
  if (!tiles.length) return null;

  const picked = tiles.find((t) => t.lever === at) ?? tiles[0];
  const answered = tiles.filter((t) => t.from === "answers").length;
  const max = tiles[0].value;

  return (
    <Section
      id="factors"
      eyebrow="How the decisions were made"
      title={`${tiles.length} factors shaped this plan`}
      aside={
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted" aria-label="Legend">
          {([3, 2, 1] as const).map((w) => (
            <li key={w} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={clsx("size-3 rounded-[3px]", WEIGHT[w].swatch)} /> {WEIGHT[w].label}
            </li>
          ))}
          <li className="inline-flex items-center gap-1">
            <Icon name="chat" size={12} /> Your answer
          </li>
          <li className="inline-flex items-center gap-1">
            <Icon name="idea" size={12} /> Inferred by Nex
          </li>
        </ul>
      }
    >
      <p className="mb-3 text-sm text-muted">
        {answered} from your answers, {tiles.length - answered} inferred by Nex from the idea. Bigger tiles shaped more of the plan; sizes are Nex’s judgment,
        not a measurement.
      </p>

      {/* Wide screens: the treemap. */}
      <div className="relative hidden w-full sm:block" style={{ aspectRatio: `${W} / ${H}` }} role="group" aria-label="Decision factors by influence">
        {placed.map(({ tile, rect }, i) => {
          const w = WEIGHT[tile.weight];
          const on = tile.lever === picked.lever;
          const small = rect.w * rect.h < 140;
          return (
            <motion.button
              key={tile.lever}
              type="button"
              onClick={() => setAt(tile.lever)}
              aria-pressed={on}
              aria-label={`${tile.name}: ${w.label}, ${tile.from === "answers" ? "from your answers" : "inferred by Nex"}${tile.steps.length ? `, settled ${tile.steps.length} step${tile.steps.length > 1 ? "s" : ""}` : ""}`}
              initial={reduce ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: reduce ? 0 : i * 0.03, duration: 0.25 }}
              className={clsx(
                "absolute flex flex-col items-start overflow-hidden rounded-lg p-2 text-left ring-inset transition hover:brightness-95",
                w.tile,
                on ? "ring-[3px] ring-accent" : "ring-0"
              )}
              style={{ left: pct(rect.x, W), top: pct(rect.y, H), width: `calc(${pct(rect.w, W)} - 3px)`, height: `calc(${pct(rect.h, H)} - 3px)` }}
            >
              <span className={clsx("flex w-full items-center gap-1 text-[0.65rem] font-semibold uppercase tracking-wider", w.sub)}>
                <Icon name={tile.from === "answers" ? "chat" : "idea"} size={10} />
                <span className="truncate">{GROUP_NAMES[tile.group]}</span>
              </span>
              <span className={clsx("mt-0.5 font-semibold leading-tight", small ? "line-clamp-2 text-xs" : "text-sm")}>{tile.name}</span>
              {!small && rect.h > 12 && <span className={clsx("mt-1 line-clamp-3 text-xs leading-snug", w.sub)}>{tile.note}</span>}
            </motion.button>
          );
        })}
      </div>

      {/* Phones: the same factors, ranked. */}
      <ol className="grid gap-1.5 sm:hidden" aria-label="Decision factors by influence">
        {tiles.map((tile) => {
          const on = tile.lever === picked.lever;
          return (
            <li key={tile.lever}>
              <button
                type="button"
                onClick={() => setAt(tile.lever)}
                aria-pressed={on}
                className={clsx("grid w-full gap-1 rounded-xl border p-2.5 text-left", on ? "border-accent bg-accent-soft/50" : "bg-surface")}
              >
                <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Icon name={FACTORS[tile.lever].icon} size={14} className="shrink-0 text-muted" />
                    <span className="truncate">{tile.name}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-muted">{WEIGHT[tile.weight].label}</span>
                </span>
                <span aria-hidden="true" className="h-1.5 rounded-full bg-surface-2">
                  <span className={clsx("block h-full rounded-full", WEIGHT[tile.weight].swatch)} style={{ width: `${(tile.value / max) * 100}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="mt-3 grid gap-1 rounded-xl bg-surface-2/60 p-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            <Icon name={FACTORS[picked.lever].icon} size={15} className="text-accent-2" /> {picked.name}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {WEIGHT[picked.weight].label} · {picked.from === "answers" ? "from your answers" : "inferred by Nex"} · {FACTORS[picked.lever].blurb}
          </p>
          {picked.note && <p className="mt-1">{picked.note}</p>}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Where it decided</p>
          {picked.steps.length ? (
            <ul className="mt-1 grid gap-0.5">
              {picked.steps.map((i) => (
                <li key={i} className="flex min-w-0 gap-1.5">
                  <span className="font-mono text-xs text-muted">{i + 1}</span>
                  <span className="min-w-0">
                    {steps[i]?.name}
                    <span className="text-muted">
                      {" "}
                      · {plan.steps[i]?.factors.filter((f) => f.lever === picked.lever).map((f) => f.label).join(", ")}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">It shaped the plan as a whole rather than one step.</p>
          )}
        </div>
      </div>
    </Section>
  );
}
