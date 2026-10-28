"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Card";
import { Actions, Eyebrow, Lead, Reveal, Stage, StageTitle } from "@/components/game/Stage";
import { NexSays } from "@/components/game/Nex";
import { Icon, leverIcon } from "@/components/ui/Icon";
import { ImpactStrip } from "@/components/viz/ImpactStrip";
import {
  ctxOf,
  lockReason,
  meters,
  monthlyCost,
  nextCard,
  optionInsight,
  recommendedId,
  remainingCards,
} from "@/lib/engine";
import { nexForCard } from "@/lib/nex";
import type { CardKind, Ctx, MeterId, Mission, Run } from "@/lib/types";

interface Props {
  mission: Mission;
  run: Run;
  onAnswer: (cardId: string, optionId: string) => void;
  onFinish: () => void;
}

const KIND: Record<CardKind, { label: string; tone: "default" | "accent" | "warning" | "accent-2" }> = {
  scene: { label: "Set the scene", tone: "default" },
  decision: { label: "Decision", tone: "accent" },
  curveball: { label: "Curveball", tone: "warning" },
  people: { label: "People", tone: "accent-2" },
};

interface Reveal {
  cardId: string;
  optionId: string;
  /** Context the choice was made in, so locks and advice reflect that moment. */
  ctx: Ctx;
  /** Meters and cost just before the choice, for the before → after strip. */
  before: Record<MeterId, number>;
  costBefore: number;
}

export function CardStage({ mission, run, onAnswer, onFinish }: Props) {
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const card = reveal ? mission.cards.find((c) => c.id === reveal.cardId)! : nextCard(mission, run);
  const answered = run.answers.length;

  if (!card) {
    return (
      <Stage>
        <Eyebrow>Decisions · complete</Eyebrow>
        <StageTitle>Every lever is set.</StageTitle>
        <Lead>Time to see how the build holds up.</Lead>
        <Actions>
          <Button onClick={onFinish} autoFocus>
            See the debrief
          </Button>
        </Actions>
      </Stage>
    );
  }

  const ctx = reveal?.ctx ?? ctxOf(run);
  const recId = recommendedId(card, ctx);
  // While revealing, the answer is already counted; otherwise this card is the next one.
  const position = reveal ? answered : answered + 1;
  const total = Math.max(answered + remainingCards(mission, run), position);
  const chosen = reveal ? card.options.find((o) => o.id === reveal.optionId)! : null;
  const followUp = nextCard(mission, run);
  const outcome = !chosen ? null : !recId ? "scene" : recId === chosen.id ? "recommended" : "tradeoff";

  const choose = (optionId: string) => {
    setReveal({
      cardId: card.id,
      optionId,
      ctx: ctxOf(run),
      before: meters(mission, run),
      costBefore: monthlyCost(mission, run).total,
    });
    onAnswer(card.id, optionId);
  };

  const next = () => {
    setReveal(null);
    if (!followUp) onFinish();
  };

  return (
    <Stage key={card.id} className={clsx(card.kind === "curveball" && "border-warning/50")}>
      <NexSays moment={nexForCard(card, outcome)} className="mb-5" />
      <Eyebrow>
        <Pill tone={KIND[card.kind].tone} className="uppercase tracking-wider">
          {KIND[card.kind].label}
        </Pill>
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <Icon name={leverIcon(card.lever)} size={15} className="text-accent" />
          {card.lever}
        </span>
        <span className="ml-auto tabular-nums">
          Card {position} of {total}
        </span>
      </Eyebrow>
      <StageTitle>{card.title}</StageTitle>
      <Lead>{card.body}</Lead>

      <div role="group" aria-label="Your options" className="mt-5 grid gap-2">
        {card.options.map((o) => {
          const locked = lockReason(o, ctx);
          const isChosen = chosen?.id === o.id;
          const isRec = !!reveal && recId === o.id;
          return (
            <button
              key={o.id}
              type="button"
              disabled={!!locked || !!reveal}
              aria-pressed={isChosen}
              onClick={() => choose(o.id)}
              className={clsx(
                "grid gap-1 rounded-xl border px-4 py-3.5 text-left transition-colors",
                "enabled:cursor-pointer enabled:hover:border-accent",
                isChosen ? "border-accent bg-accent-soft ring-1 ring-inset ring-accent" : "bg-surface",
                isRec && !isChosen && "border-dashed border-success",
                !isChosen && !isRec && (locked || reveal) && "opacity-60"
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
              {isRec && (
                <span className="text-[0.7rem] font-bold uppercase tracking-wider text-success">
                  {isChosen ? "Recommended: your pick" : "Recommended"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {chosen && (
        <Reveal
          tone={!recId || recId === chosen.id ? "good" : "nudge"}
          title={outcome === "scene" ? "What this means" : outcome === "recommended" ? "Why it works" : "The trade-off"}
        >
          <p>{optionInsight(chosen, ctx)}</p>
          {recId && recId !== chosen.id && (
            <p className="text-sm text-muted">
              Recommended here: “{card.options.find((o) => o.id === recId)!.label}”
            </p>
          )}
          <div className="mt-2">
            <ImpactStrip
              before={reveal!.before}
              after={meters(mission, run)}
              costBefore={reveal!.costBefore}
              costAfter={monthlyCost(mission, run).total}
            />
          </div>
          <Actions>
            <Button onClick={next} autoFocus>
              {followUp ? "Next card" : "Finish"}
            </Button>
          </Actions>
        </Reveal>
      )}
    </Stage>
  );
}
