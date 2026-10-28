"use client";

import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Actions, Stage } from "@/components/ui/Stage";
import { LevelMix } from "@/components/flow/LevelMix";
import { LevelPill } from "@/components/flow/LevelPill";
import { Sources } from "@/components/flow/Sources";
import type { PlanResult } from "@/lib/flow/schema";
import { usesModel } from "@/lib/levels";

/** Step 4: the level of AI for each sub-step, the reason in one line, and who checks the result. */
export function WhereAI({
  names,
  plan,
  onStack,
  onChangeAnswers,
}: {
  names: string[];
  plan: PlanResult;
  onStack: () => void;
  onChangeAnswers: () => void;
}) {
  const ai = plan.steps.filter((s) => usesModel(s.level)).length;
  return (
    <Stage>
      <NexSays
        moment={
          ai === 0
            ? { emotion: "star", line: "No step needs a model. The cheapest AI is the one you never run." }
            : { emotion: "idea", line: `${ai} of ${names.length} steps need a model. Here’s where, and why.` }
        }
        glow
        className="mb-4"
      />

      <LevelMix levels={plan.steps.map((s) => s.level)} />

      <ol className="mt-4 grid gap-2">
        {names.map((name, i) => {
          const p = plan.steps[i];
          return (
            <li key={`${i}-${name}`} className="rounded-xl border bg-surface px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-semibold">{name}</span>
                <LevelPill level={p.level} />
              </div>
              <p className="mt-1 text-sm text-muted">{p.why}</p>
              {p.personChecks && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-warning">
                  <Icon name="people" size={13} /> A person checks this
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-4 text-sm">{plan.summary}</p>
      <Sources sources={plan.sources} />

      <Actions>
        {ai > 0 && (
          <Button onClick={onStack}>
            Find me the tech stack <Icon name="arrow" size={15} />
          </Button>
        )}
        <Button variant="secondary" onClick={onChangeAnswers}>
          Change my answers
        </Button>
      </Actions>
    </Stage>
  );
}
