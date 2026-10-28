"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { BuildPanel } from "@/components/game/BuildPanel";
import { Breakdown } from "@/components/game/Breakdown";
import { Brief } from "@/components/game/Brief";
import { CardStage } from "@/components/game/CardStage";
import { Debrief } from "@/components/game/Debrief";
import { Meters } from "@/components/game/Meters";
import { answerCard, chooseTier, meters, newRun, verdict } from "@/lib/engine";
import { useResultsStore } from "@/lib/game-store";
import { missionById } from "@/lib/missions";
import type { MeterId, Phase, Run } from "@/lib/types";

const PHASES: { id: Phase; label: string }[] = [
  { id: "brief", label: "Brief" },
  { id: "breakdown", label: "Break it down" },
  { id: "cards", label: "Decisions" },
  { id: "debrief", label: "Debrief" },
];

function Journey({ phase }: { phase: Phase }) {
  const current = PHASES.findIndex((p) => p.id === phase);
  return (
    <nav aria-label="Mission progress" className="no-print mb-4">
      <ol className="flex gap-1">
        {PHASES.map((p, i) => {
          const state = i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li
              key={p.id}
              aria-current={state === "current" ? "step" : undefined}
              className={clsx(
                "flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold",
                state === "current" ? "flex-1 bg-surface text-foreground ring-2 ring-inset ring-accent" : "bg-surface-2",
                state === "done" && "text-success",
                state === "todo" && "text-muted",
                state !== "current" && "flex-none sm:flex-1"
              )}
            >
              <span
                aria-hidden="true"
                className="grid size-5.5 shrink-0 place-items-center rounded-full border-2 border-current text-[0.7rem]"
              >
                {state === "done" ? "✓" : i + 1}
              </span>
              <span className={clsx("truncate", state !== "current" && "sr-only sm:not-sr-only")}>{p.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function MissionGame({ missionId }: { missionId: string }) {
  const mission = missionById(missionId)!;
  const router = useRouter();
  const record = useResultsStore((s) => s.record);
  const [run, setRun] = useState<Run>(() => newRun(mission));
  const [previous, setPrevious] = useState<Record<MeterId, number> | null>(null);

  // New screen or step: start at the top so the primary action is in view.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [run.phase, run.stepIndex, run.answers.length]);

  const finish = () => {
    const m = meters(mission, run);
    setPrevious(useResultsStore.getState().results[mission.id]?.meters ?? null);
    record(mission.id, { level: verdict(m).level, meters: m });
    setRun({ ...run, phase: "debrief" });
  };

  const values = meters(mission, run);
  const playing = run.phase !== "debrief";

  return (
    <>
      <Journey phase={run.phase} />

      {playing && (
        <div className="sticky top-0 z-10 -mx-4 mb-4 border-b bg-background px-4 py-2 lg:hidden">
          <Meters values={values} compact />
        </div>
      )}

      <div className={clsx("grid gap-4", playing && "lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start")}>
        <div className="min-w-0">
          {run.phase === "brief" && <Brief mission={mission} onStart={() => setRun({ ...run, phase: "breakdown" })} />}
          {run.phase === "breakdown" && (
            <Breakdown
              key={run.stepIndex}
              mission={mission}
              run={run}
              onChoose={(stepId, tier) => setRun(chooseTier(run, stepId, tier))}
              onNext={() =>
                setRun(
                  run.stepIndex >= mission.steps.length
                    ? { ...run, phase: "cards" }
                    : { ...run, stepIndex: run.stepIndex + 1 }
                )
              }
            />
          )}
          {run.phase === "cards" && (
            <CardStage
              mission={mission}
              run={run}
              onAnswer={(cardId, optionId) => setRun(answerCard(mission, run, cardId, optionId))}
              onFinish={finish}
            />
          )}
          {run.phase === "debrief" && (
            <Debrief
              mission={mission}
              run={run}
              previous={previous}
              onReplay={() => {
                setRun({ ...newRun(mission), phase: "breakdown" });
                setPrevious(null);
              }}
              onHome={() => router.push("/")}
            />
          )}
        </div>

        {playing && (
          <aside aria-label="Scoreboard" className="grid gap-4 lg:sticky lg:top-3">
            <div className="hidden lg:block">
              <Meters values={values} />
            </div>
            <BuildPanel mission={mission} run={run} />
          </aside>
        )}
      </div>
    </>
  );
}
