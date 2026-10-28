import { Button } from "@/components/ui/Button";
import { Actions, Eyebrow, Lead, Stage, StageTitle } from "@/components/game/Stage";
import { NexSays } from "@/components/game/Nex";
import { ProcessMap } from "@/components/viz/ProcessMap";
import { newRun } from "@/lib/engine";
import { nexForBrief } from "@/lib/nex";
import { Icon } from "@/components/ui/Icon";
import type { Mission } from "@/lib/types";

const SENSITIVITY: Record<string, string> = {
  public: "Public data",
  confidential: "Confidential business data",
  personal: "Personal data",
  regulated: "Regulated data",
};

/** What Claude made of the visitor's idea, labelled with the model that produced it. */
export function AiRead({ mission }: { mission: Mission }) {
  if (!mission.ai) return null;
  return (
    <section className="mt-5 rounded-xl border border-tier-none/50 bg-[var(--success-soft)] p-4">
      <p className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-success">
        <Icon name="quality" size={14} /> AI recommendation
        <span className="rounded-full border border-success/30 px-2 py-0.5 font-mono text-[0.65rem] normal-case tracking-normal">
          {mission.ai.model}
        </span>
      </p>
      <p className="mt-2">{mission.ai.recommendation}</p>
      <p className="mt-2 text-sm text-muted">
        Data: <span className="font-semibold text-foreground">{SENSITIVITY[mission.ai.dataSensitivity] ?? mission.ai.dataSensitivity}</span>.
        The hosting and data cards adapt to it.
      </p>
    </section>
  );
}

export function Brief({ mission, onStart }: { mission: Mission; onStart: () => void }) {
  return (
    <Stage>
      <NexSays moment={nexForBrief(mission)} className="mb-5" />
      <Eyebrow>Mission brief · {mission.team}</Eyebrow>
      <StageTitle>{mission.title}</StageTitle>
      <Lead>{mission.tagline}</Lead>

      <figure className="mt-5 rounded-xl border-l-4 border-accent bg-surface-2 px-4 py-3.5">
        <blockquote className="text-lg italic">“{mission.persona.quote}”</blockquote>
        <figcaption className="mt-1.5 text-sm font-semibold text-muted">
          {mission.persona.name}, {mission.persona.role}
        </figcaption>
      </figure>

      {mission.ai && <AiRead mission={mission} />}

      <h3 className="mb-2 mt-6 font-bold">Today</h3>
      <ul className="grid list-disc gap-1 pl-5">
        {mission.today.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <dl className="mt-5 flex flex-wrap gap-3">
        <div className="rounded-xl border px-3.5 py-2.5">
          <dt className="text-xs font-semibold text-muted">Volume</dt>
          <dd className="font-bold">
            {mission.volume.amount.toLocaleString("en-US")} {mission.volume.unit}
          </dd>
        </div>
        <div className="rounded-xl border px-3.5 py-2.5">
          <dt className="text-xs font-semibold text-muted">Running budget</dt>
          <dd className="font-bold">${mission.budgetMonthly.toLocaleString("en-US")} / month</dd>
        </div>
      </dl>

      <h3 className="mb-2 mt-6 font-bold">The idea, as steps</h3>
      <ProcessMap mission={mission} run={newRun(mission)} />

      <p className="mt-5 text-sm text-muted">
        First, break the idea into steps and place each on the AI ladder. Then the real world pushes back: data rules,
        cost, vendors, geopolitics and people. Watch the meters; there is no perfect build, only a balanced one.
      </p>

      <Actions>
        <Button onClick={onStart} autoFocus>
          Break it down
        </Button>
      </Actions>
    </Stage>
  );
}
