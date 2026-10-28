"use client";

import { clsx } from "clsx";
import { NexSays } from "@/components/game/Nex";
import { Reveal } from "@/components/game/Stage";
import { Button } from "@/components/ui/Button";
import { Meters } from "@/components/game/Meters";
import { ImpactStrip } from "@/components/viz/ImpactStrip";
import {
  answerCard,
  chooseTier,
  ctxOf,
  lockReason,
  meters,
  monthlyCost,
  newRun,
  optionInsight,
  recommendedId,
} from "@/lib/engine";
import { missionById } from "@/lib/missions";
import { nexForCard } from "@/lib/nex";
import { useHasMounted } from "@/lib/useHasMounted";
import { useWarmupStore } from "@/lib/warmup-store";

// A real moment from the RFP mission: steps on their recommended rungs, and the bid contains CUI.
const mission = missionById("rfp")!;
const base = answerCard(
  mission,
  mission.steps.reduce((r, s) => chooseTier(r, s.id, s.ideal), newRun(mission)),
  "data",
  "cui"
);
const card = mission.cards.find((c) => c.id === "env")!;

/**
 * Warm-up 3: one choice, five meters. Runs the actual engine on a mission card, so locks, meters and
 * cost are exactly what the mission would show. The player can try every option.
 */
export function TradeoffDemo() {
  const mounted = useHasMounted();
  const pick = useWarmupStore((s) => (mounted ? s.tradeoffPick : null));
  const pickTradeoff = useWarmupStore((s) => s.pickTradeoff);
  const ctx = ctxOf(base);
  const rec = recommendedId(card, ctx);
  const chosen = card.options.find((o) => o.id === pick) ?? null;
  const after = chosen ? answerCard(mission, base, card.id, chosen.id) : null;
  const outcome = !chosen ? null : chosen.id === rec ? "recommended" : "tradeoff";

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="grid content-start gap-4">
        <NexSays moment={nexForCard(card, outcome)} />
        <div>
          <p className="text-sm text-muted">
            A proposal team’s AI drafts bid answers. This bid contains <strong className="text-foreground">CUI</strong>{" "}
            (controlled defense data).
          </p>
          <p className="mt-1 font-display text-2xl font-semibold leading-snug">{card.title}</p>
        </div>
        <div role="group" aria-label="Where it runs" className="grid gap-2">
          {card.options.map((o) => {
            const locked = lockReason(o, ctx);
            const isPick = pick === o.id;
            return (
              <button
                key={o.id}
                type="button"
                disabled={!!locked}
                aria-pressed={isPick}
                onClick={() => pickTradeoff(o.id)}
                className={clsx(
                  "grid gap-0.5 rounded-xl border px-4 py-3 text-left transition-colors",
                  "enabled:cursor-pointer enabled:hover:border-accent",
                  isPick ? "border-accent bg-accent-soft ring-1 ring-inset ring-accent" : "bg-surface",
                  locked && "opacity-60"
                )}
              >
                <span className="font-semibold">{o.label}</span>
                {o.detail && <span className="text-sm text-muted">{o.detail}</span>}
                {locked && (
                  <span className="text-sm font-semibold text-danger">
                    <span aria-hidden="true">🔒 </span>
                    {locked}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid content-start gap-3">
        {chosen && after ? (
          <Reveal tone={outcome === "recommended" ? "good" : "nudge"} title={outcome === "recommended" ? "Why it works" : "The trade-off"}>
            <p>{optionInsight(chosen, ctx)}</p>
            <div className="mt-2">
              <ImpactStrip
                before={meters(mission, base)}
                after={meters(mission, after)}
                costBefore={monthlyCost(mission, base).total}
                costAfter={monthlyCost(mission, after).total}
              />
            </div>
            <p className="mt-1 text-sm text-muted">Try another option: every one moves the meters differently.</p>
            <div>
              <Button variant="secondary" onClick={() => pickTradeoff(null)}>
                Reset
              </Button>
            </div>
          </Reveal>
        ) : (
          <div className="rounded-2xl border bg-surface p-4">
            <p className="mb-3 text-sm font-semibold">The five meters right now</p>
            <Meters values={meters(mission, base)} framed={false} />
            <p className="mt-3 text-sm text-muted">Pick where it runs and watch which meters move.</p>
          </div>
        )}
      </div>
    </div>
  );
}
