import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Actions, Eyebrow, Lead, Reveal, Stage, StageTitle } from "@/components/game/Stage";
import { TIERS, tierName } from "@/lib/catalog";
import { NexSays } from "@/components/game/Nex";
import { ProcessMap } from "@/components/viz/ProcessMap";
import { TierMix } from "@/components/viz/TierMix";
import { fitOf, noModelSteps } from "@/lib/engine";
import { nexForStep, nexForSummary } from "@/lib/nex";
import { TIER_CLASSES } from "@/lib/theme";
import type { Mission, Run, TierId } from "@/lib/types";

interface Props {
  mission: Mission;
  run: Run;
  onChoose: (stepId: string, tier: TierId) => void;
  onNext: () => void;
}

// Nex gives the reaction; the panel explains the rung.
const FIT_COPY = {
  ideal: { tone: "good", title: "Why this rung fits" },
  acceptable: { tone: "ok", title: "Reasonable. Why the recommended rung fits better" },
  over: { tone: "nudge", title: "Not quite: this climbs higher than it needs to" },
  under: { tone: "nudge", title: "Not quite: AI would add real value here" },
} as const;

export function Breakdown({ mission, run, onChoose, onNext }: Props) {
  const total = mission.steps.length;

  if (run.stepIndex >= total) {
    const none = noModelSteps(mission, run);
    return (
      <Stage>
        <NexSays moment={nexForSummary(none, total)} size={84} glow className="mb-5" />
        <Eyebrow>Break it down · complete</Eyebrow>
        <StageTitle>
          {none} of {total} steps need no model.
        </StageTitle>
        <Lead>
          {none >= total - 1
            ? "This idea barely needs AI. That is a good outcome, not a failure."
            : "AI belongs in a few places, not everywhere. Next, the real world pushes back: data, cost, rules and people."}
        </Lead>
        <div className="mt-6 grid gap-5">
          <ProcessMap mission={mission} run={run} />
          <TierMix mission={mission} run={run} />
        </div>
        <Actions>
          <Button onClick={onNext} autoFocus>
            Start the decisions
          </Button>
        </Actions>
      </Stage>
    );
  }

  const step = mission.steps[run.stepIndex];
  const chosen = run.stepTiers[step.id];
  const first = run.firstCalls[step.id];
  const fit = first ? FIT_COPY[fitOf(step, first)] : null;

  return (
    <Stage>
      <NexSays moment={nexForStep(first ? fitOf(step, first) : null)} className="mb-5" />
      <ProcessMap mission={mission} run={run} current={run.stepIndex} className="mb-5" />
      <Eyebrow>
        Break it down · step {run.stepIndex + 1} of {total}
      </Eyebrow>
      <StageTitle>{step.name}</StageTitle>
      <Lead>{step.detail}</Lead>

      <fieldset className="mt-5 min-w-0" disabled={!!first}>
        <legend className="mb-2.5 font-semibold">How much AI does this step need? Climb only as high as you must.</legend>
        <div className="flex flex-col-reverse gap-2">
          {TIERS.map((t) => {
            const isChosen = chosen === t.id;
            const isIdeal = !!first && t.id === step.ideal;
            const c = TIER_CLASSES[t.id];
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={isChosen}
                onClick={() => onChoose(step.id, t.id)}
                className={clsx(
                  "relative grid gap-0.5 overflow-hidden rounded-xl border py-3 pl-5 pr-4 text-left transition-colors",
                  "enabled:cursor-pointer enabled:hover:border-current",
                  isChosen ? clsx(c.border, c.soft, "ring-1 ring-inset ring-current") : "bg-surface",
                  isIdeal && !isChosen && "border-dashed border-success",
                  isChosen && c.text
                )}
              >
                <span className={clsx("absolute inset-y-0 left-0 w-1.5", c.solid)} aria-hidden="true" />
                <span className="font-bold text-foreground">{t.name}</span>
                <span className="text-sm text-muted">{t.example}</span>
                {isIdeal && (
                  <span className="mt-1 text-[0.7rem] font-bold uppercase tracking-wider text-success">
                    {mission.ai ? "Claude’s pick" : "Recommended"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      {fit && (
        <Reveal tone={fit.tone} title={fit.title}>
          <p>{step.why}</p>
          <Actions>
            {chosen !== step.ideal && (
              <Button variant="secondary" onClick={() => onChoose(step.id, step.ideal)}>
                Switch to {tierName(step.ideal)}
              </Button>
            )}
            <Button onClick={onNext} autoFocus>
              {run.stepIndex === total - 1 ? "See the breakdown" : "Next step"}
            </Button>
          </Actions>
        </Reveal>
      )}
    </Stage>
  );
}
