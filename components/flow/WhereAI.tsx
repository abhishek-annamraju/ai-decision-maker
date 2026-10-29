"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { DecisionCard, DecisionGrid, FactorTags, LevelBadge, WhyPanel } from "@/components/flow/DecisionCard";
import { LevelMix } from "@/components/flow/LevelMix";
import { Sources } from "@/components/flow/Sources";
import { cardContext } from "@/lib/flow/context";
import { FACTORS, type Fact } from "@/lib/flow/questions";
import type { ChatChange, PlanResult } from "@/lib/flow/schema";
import { LEVELS, usesModel, type Level } from "@/lib/levels";

const STARTERS = ["Why this level?", "Could it be simpler?", "What could go wrong?"];

/**
 * Step 4: a grid of cards, one per sub-step, each showing its level. Opening a card shows why, an
 * example of what the step produces, and the top options (Nex's recommendation plus up to two other
 * levels) to choose from; Nex can also propose a change in chat.
 */
export function WhereAI({
  idea,
  title,
  steps,
  plan,
  levels,
  changes,
  facts,
  onLevel,
  onStack,
  onChangeAnswers,
}: {
  idea: string;
  title: string;
  steps: { name: string; detail: string }[];
  plan: PlanResult;
  /** The level in use per step (the user's pick or Nex's recommendation). */
  levels: Level[];
  changes: Record<string, string>;
  facts: Fact[];
  onLevel: (index: number, level: Level, note?: string) => void;
  onStack: () => void;
  onChangeAnswers: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const ai = levels.filter(usesModel).length;

  return (
    <section aria-labelledby="fit-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="grid grid-cols-[minmax(0,1fr)] items-end gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 4 of 6 · Where AI fits</p>
          <h2 id="fit-title" className="mt-1 text-balance font-display text-lg font-semibold leading-tight sm:text-xl">
            {ai === 0 ? "No step needs a model." : `${ai} of ${steps.length} steps need a model.`}{" "}
            <span className="marker">{ai === 0 ? "The cheapest AI is none." : "Open a card to see why, or change it."}</span>
          </h2>
        </div>
        <LevelMix levels={levels} />
      </header>

      {plan.factors?.length > 0 && (
        <section aria-labelledby="weighed-title" className="rounded-2xl border bg-surface/90 p-3 backdrop-blur">
          <h3 id="weighed-title" className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
            Nex weighed {plan.factors.length} decision factors
            <span className="text-xs font-normal text-muted">
              {plan.factors.filter((f) => f.from === "answers").length} from your answers, the rest inferred from the idea
            </span>
          </h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {plan.factors.map((f) => (
              <li
                key={f.lever}
                title={f.note}
                className={clsx(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                  f.weight === 3 ? "bg-heat-3 text-white" : f.weight === 2 ? "bg-heat-2" : "bg-heat-1 ring-1 ring-border"
                )}
              >
                <Icon name={f.from === "answers" ? "chat" : "idea"} size={11} />
                {FACTORS[f.lever].name}
                <span className="sr-only">
                  {" "}
                  ({f.weight === 3 ? "decisive" : f.weight === 2 ? "shaped it" : "checked"}, {f.from === "answers" ? "from your answers" : "inferred"}): {f.note}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <DecisionGrid label="Sub-steps and their level of AI">
        {steps.map((step, i) => {
          const p = plan.steps[i];
          const level = levels[i];
          // Nex's recommendation first, then the alternatives; a level picked in chat joins the list.
          const options: { level: Level; note: string }[] = [
            { level: p.level, note: p.why },
            ...p.alternatives.map((a) => ({ level: a.level, note: a.tradeoff })),
          ];
          if (!options.some((o) => o.level === level)) options.push({ level, note: changes[`plan:${i}`] ?? "Your choice" });
          return (
            <DecisionCard
              key={`${i}-${step.name}`}
              n={i + 1}
              level={level}
              icon={p.icon}
              title={step.name}
              line={p.example ? `e.g. ${p.example}` : step.detail}
              tag={level === p.level ? p.tag : LEVELS[level].does}
              changed={level !== p.level ? (changes[`plan:${i}`] ?? `Nex recommended ${LEVELS[p.level].name}`) : undefined}
              chips={<FactorTags factors={p.factors} limit={3} />}
              open={open === i}
              onToggle={() => setOpen(open === i ? null : i)}
              ask={{
                idea,
                title,
                mode: "plan",
                context: cardContext({ mode: "plan", step, plan: p, level, facts }),
                starters: STARTERS,
                onApply: (c: ChatChange) => c.level && onLevel(i, c.level, c.summary),
              }}
            >
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="grid content-start gap-3">
                  {step.detail && <p className="text-sm text-muted">{step.detail}</p>}
                  {p.factors.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">Decision factors</p>
                      <FactorTags factors={p.factors} />
                      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[0.7rem] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="chat" size={10} className="text-accent" /> From your answers
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Icon name="gear" size={10} /> From the work itself
                        </span>
                      </p>
                    </div>
                  )}
                  <WhyPanel level={p.level} title={`Why Nex picks ${LEVELS[p.level].phrase}`}>
                    {p.why}
                    {p.personChecks && (
                      <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-warning">
                        <Icon name="people" size={13} /> A person checks this
                      </span>
                    )}
                  </WhyPanel>
                  {p.example && (
                    <figure className="m-0 rounded-xl border bg-background/70 p-3">
                      <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">Example</figcaption>
                      <p className="mt-1 text-sm">{p.example}</p>
                    </figure>
                  )}
                </div>

                <fieldset className="min-w-0">
                  <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Top options</legend>
                  <div className="grid gap-2">
                    {options.map((o) => {
                      const on = o.level === level;
                      return (
                        <label
                          key={o.level}
                          className={clsx(
                            "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-2.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                            on ? "border-accent bg-accent-soft/60" : "border-border bg-surface hover:border-accent/50"
                          )}
                        >
                          <input type="radio" name={`level-${i}`} checked={on} onChange={() => onLevel(i, o.level)} className="sr-only" />
                          <LevelBadge level={o.level} size="sm" />
                          <span className="min-w-0 flex-1 text-sm">
                            {o.level === p.level && (
                              <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-accent-contrast">
                                <Icon name="star" size={10} /> Nex recommends
                              </span>
                            )}
                            <span className="block text-foreground/80">{o.level === p.level ? LEVELS[o.level].plain : o.note}</span>
                          </span>
                          {on && <Icon name="check" size={16} strokeWidth={3} className="mt-1 shrink-0 text-accent" />}
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-muted">Changing a level redoes the tech stack for it.</p>
                </fieldset>
              </div>
            </DecisionCard>
          );
        })}
      </DecisionGrid>

      <Sources sources={plan.sources} />

      <div className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <Button variant="secondary" onClick={onChangeAnswers}>
          <Icon name="back" size={15} /> Change my answers
        </Button>
        <Button onClick={onStack}>
          Next: find me the tech stack <Icon name="arrow" size={15} />
        </Button>
      </div>
    </section>
  );
}
