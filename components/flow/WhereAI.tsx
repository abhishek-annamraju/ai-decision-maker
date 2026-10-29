"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { LevelMix } from "@/components/flow/LevelMix";
import { Sources } from "@/components/flow/Sources";
import { StepCard, StepList } from "@/components/flow/StepCard";
import { cardContext } from "@/lib/flow/context";
import type { Fact } from "@/lib/flow/questions";
import type { PlanResult } from "@/lib/flow/schema";
import { LEVELS, usesModel } from "@/lib/levels";

const STARTERS = ["Why this level?", "Could it be simpler?", "What could go wrong?"];

/**
 * Step 4: each sub-step on the journey line with its level, why, and an example of what it produces.
 * The heading says how many steps need a model; the legend shows the mix at a glance.
 */
export function WhereAI({
  idea,
  title,
  steps,
  plan,
  facts,
  onStack,
  onChangeAnswers,
}: {
  idea: string;
  title: string;
  steps: { name: string; detail: string }[];
  plan: PlanResult;
  facts: Fact[];
  onStack: () => void;
  onChangeAnswers: () => void;
}) {
  const ai = plan.steps.filter((s) => usesModel(s.level)).length;
  return (
    <section aria-labelledby="fit-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="grid grid-cols-[minmax(0,1fr)] items-end gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 4 of 5 · Where AI fits</p>
          <h2 id="fit-title" className="mt-1 text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
            {ai === 0 ? "No step needs a model." : `${ai} of ${steps.length} steps need a model.`}{" "}
            <span className="marker">{ai === 0 ? "The cheapest AI is none." : "Here’s where, and why."}</span>
          </h2>
        </div>
        <LevelMix levels={plan.steps.map((s) => s.level)} />
      </header>

      <StepList label="Sub-steps and their level of AI">
        {steps.map((step, i) => {
          const p = plan.steps[i];
          return (
            <StepCard
              key={`${i}-${step.name}`}
              n={i + 1}
              level={p.level}
              icon={p.icon}
              title={step.name}
              detail={step.detail}
              tag={p.tag}
              whyTitle={`Why ${LEVELS[p.level].phrase}?`}
              why={p.why}
              aside={
                p.example ? (
                  <figure className="m-0 h-full rounded-xl border bg-background/70 p-3">
                    <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">Example</figcaption>
                    <p className="mt-1 text-sm">{p.example}</p>
                  </figure>
                ) : null
              }
              ask={{ idea, title, context: cardContext(step, p, facts), starters: STARTERS }}
            >
              {p.personChecks && (
                <p className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                  <Icon name="people" size={13} /> A person checks this
                </p>
              )}
            </StepCard>
          );
        })}
      </StepList>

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
