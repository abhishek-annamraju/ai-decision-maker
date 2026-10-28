"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/game/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Reveal } from "@/components/game/Stage";
import { TIERS, tierName } from "@/lib/catalog";
import { fitOf } from "@/lib/engine";
import { nexForStep } from "@/lib/nex";
import { TIER_CLASSES } from "@/lib/theme";
import { useHasMounted } from "@/lib/useHasMounted";
import { RUNG_TASKS } from "@/lib/warmup";
import { useWarmupStore } from "@/lib/warmup-store";

/**
 * Warm-up 1: think → commit → reveal → explain, three times. Each task is answered by tapping a step
 * on a mini staircase; the reveal shows the recommended rung and why, with Nex reacting to the fit.
 */
export function RungQuiz() {
  const mounted = useHasMounted();
  const picks = useWarmupStore((s) => s.rungPicks);
  const pickRung = useWarmupStore((s) => s.pickRung);
  const reset = useWarmupStore((s) => s.reset);
  const answered = mounted ? picks : {};
  const firstOpen = RUNG_TASKS.findIndex((t) => !answered[t.id]);
  const [viewing, setViewing] = useState<number | null>(null);
  const index = viewing ?? (firstOpen === -1 ? RUNG_TASKS.length : firstOpen);

  if (index >= RUNG_TASKS.length) {
    const onTarget = RUNG_TASKS.filter((t) => {
      const f = fitOf(t, answered[t.id]!);
      return f === "ideal" || f === "acceptable";
    }).length;
    return (
      <div className="grid gap-4">
        <NexSays
          moment={{
            emotion: onTarget === RUNG_TASKS.length ? "star" : "confident",
            line:
              onTarget === RUNG_TASKS.length
                ? "Three for three. You climb only as high as you must."
                : `${onTarget} of ${RUNG_TASKS.length} on target. The missions will sharpen the rest.`,
          }}
          glow={onTarget === RUNG_TASKS.length}
        />
        <ul className="grid gap-2">
          {RUNG_TASKS.map((t) => {
            const pick = answered[t.id]!;
            const f = fitOf(t, pick);
            const ok = f === "ideal" || f === "acceptable";
            return (
              <li key={t.id} className="flex items-start gap-3 rounded-xl border bg-surface p-3 text-sm">
                <Icon name={ok ? "check" : "redo"} size={18} className={clsx("mt-0.5 shrink-0", ok ? "text-success" : "text-warning")} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.task}</span>
                  <span className="text-muted">
                    You said {tierName(pick)}
                    {!ok && <> · recommended {tierName(t.ideal)}</>}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              reset();
              setViewing(0);
            }}
          >
            Try the warm-up again
          </Button>
        </div>
      </div>
    );
  }

  const task = RUNG_TASKS[index];
  const pick = answered[task.id];
  const fit = pick ? fitOf(task, pick) : null;

  return (
    <div className="grid gap-4">
      <NexSays moment={nexForStep(fit)} />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Task {index + 1} of {RUNG_TASKS.length}
        </p>
        <p className="mt-1 font-display text-2xl font-semibold leading-snug">{task.task}</p>
        <p className="mt-1 text-muted">{task.detail}</p>
      </div>

      <fieldset disabled={!!pick} className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">Tap the lowest rung that does the job</legend>
        <div className="flex items-end gap-1.5 sm:gap-2">
          {TIERS.map((t, i) => {
            const isPick = pick === t.id;
            const isIdeal = !!pick && t.id === task.ideal;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={isPick}
                onClick={() => {
                  // Stay on this task so the reveal shows; "Next task" moves on.
                  setViewing(index);
                  pickRung(task.id, t.id);
                }}
                style={{ height: 56 + i * 14 }}
                className={clsx(
                  "group relative flex min-w-0 flex-1 flex-col items-center justify-end rounded-t-xl border border-b-0 px-1 pb-2 text-center transition",
                  "enabled:cursor-pointer enabled:hover:-translate-y-1 enabled:hover:bg-surface",
                  isPick ? clsx(TIER_CLASSES[t.id].soft, "ring-2 ring-inset ring-foreground/70") : "bg-surface-2",
                  isIdeal && !isPick && "outline-2 outline-dashed outline-success"
                )}
              >
                <span className={clsx("absolute inset-x-0 top-0 h-1.5 rounded-t-xl", TIER_CLASSES[t.id].solid)} aria-hidden="true" />
                <span className="text-xs font-bold sm:text-sm">{t.short}</span>
                {isIdeal && <span className="text-[0.6rem] font-bold uppercase tracking-wider text-success">Best</span>}
              </button>
            );
          })}
        </div>
        <div className="h-1 rounded-b bg-border" aria-hidden="true" />
      </fieldset>

      {pick && fit && (
        <Reveal
          tone={fit === "ideal" ? "good" : fit === "acceptable" ? "ok" : "nudge"}
          title={fit === "ideal" ? "Right rung" : `Recommended: ${tierName(task.ideal)}`}
        >
          <p>{task.why}</p>
          <div className="mt-2">
            <Button onClick={() => setViewing(index + 1)} autoFocus>
              {index === RUNG_TASKS.length - 1 ? "See how you did" : "Next task"}
            </Button>
          </div>
        </Reveal>
      )}
    </div>
  );
}
