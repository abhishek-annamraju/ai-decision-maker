"use client";

import type { ReactNode } from "react";
import { MissionList } from "@/components/game/MissionList";
import { NexSays } from "@/components/game/Nex";
import { CostExplorer } from "@/components/home/CostExplorer";
import { InView } from "@/components/home/InView";
import { JourneyBar, type JourneyStop } from "@/components/home/JourneyBar";
import { RungQuiz } from "@/components/home/RungQuiz";
import { TradeoffDemo } from "@/components/home/TradeoffDemo";
import { HowItWorks } from "@/components/viz/HowItWorks";
import { LadderHero } from "@/components/viz/LadderHero";
import { useHasMounted } from "@/lib/useHasMounted";
import { RUNG_TASKS } from "@/lib/warmup";
import { useWarmupStore } from "@/lib/warmup-store";

function Section({
  id,
  kicker,
  title,
  intro,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20">
      <InView>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{kicker}</p>
        <h2 id={`${id}-title`} className="text-balance mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">
          {title}
        </h2>
        <p className="mt-2 max-w-[60ch] text-lg text-muted">{intro}</p>
        <div className="card-shadow mt-6 rounded-3xl border bg-surface/90 p-5 backdrop-blur-sm sm:p-7">{children}</div>
      </InView>
    </section>
  );
}

/** The scrolling part of the home page: three warm-ups that teach the ladder, then the missions. */
export function HomeJourney() {
  const mounted = useHasMounted();
  const rungPicks = useWarmupStore((s) => s.rungPicks);
  const costGuess = useWarmupStore((s) => s.costGuess);
  const tradeoffPick = useWarmupStore((s) => s.tradeoffPick);

  const done = {
    rung: mounted && RUNG_TASKS.every((t) => rungPicks[t.id]),
    cost: mounted && costGuess !== null,
    tradeoff: mounted && tradeoffPick !== null,
  };
  const warmedUp = done.rung && done.cost && done.tradeoff;

  const stops: JourneyStop[] = [
    { id: "rung", label: "Spot the rung", done: done.rung },
    { id: "cost", label: "Feel the cost", done: done.cost },
    { id: "tradeoff", label: "One choice, five meters", done: done.tradeoff },
    { id: "missions", label: "Missions", done: false },
  ];

  return (
    <div className="grid gap-20 sm:gap-24">
      {/* A direct child of the journey grid, so it stays stuck for the whole scroll. */}
      <JourneyBar stops={stops} className="-mb-12 self-start sm:-mb-16" />

      <Section
        id="rung"
        kicker="Warm-up 1 · 1 minute"
        title="Spot the rung"
        intro="Three everyday tasks. For each one, pick the lowest rung of the ladder that still does the job."
      >
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <RungQuiz />
          <div className="rounded-2xl bg-surface-2/70 p-4">
            <p className="font-display text-lg font-semibold">The ladder</p>
            <p className="mb-3 text-sm text-muted">Each rung up buys capability and costs more to run, govern and trust.</p>
            <LadderHero />
          </div>
        </div>
      </Section>

      <Section
        id="cost"
        kicker="Warm-up 2 · 30 seconds"
        title="Feel the cost"
        intro="The rungs aren’t priced alike. Guess the gap, then drag the volume and watch it compound."
      >
        <CostExplorer />
      </Section>

      <Section
        id="tradeoff"
        kicker="Warm-up 3 · 30 seconds"
        title="One choice, five meters"
        intro="A real card from the first mission. Every option moves Budget, Risk, Speed, Trust and Value differently. There is no perfect score."
      >
        <TradeoffDemo />
      </Section>

      <section id="missions" aria-labelledby="missions-title" className="scroll-mt-20">
        <InView>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">The real thing</p>
          <h2 id="missions-title" className="mt-1 font-display text-3xl font-semibold leading-tight sm:text-4xl">
            Missions
          </h2>
          <NexSays
            moment={
              warmedUp
                ? { emotion: "star", line: "Warm-up complete. You’re ready for a real mission." }
                : { emotion: "wink", line: "Warm-up or not, you can start any mission now." }
            }
            glow={warmedUp}
            size={84}
            className="mt-4"
          />
          <div className="mt-6">
            <MissionList />
          </div>
          <div className="mt-10">
            <HowItWorks />
          </div>
        </InView>
      </section>
    </div>
  );
}
