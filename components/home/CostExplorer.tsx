"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/game/Nex";
import { Reveal } from "@/components/game/Stage";
import { TIERS, costPer1000 } from "@/lib/catalog";
import { TIER_CLASSES } from "@/lib/theme";
import { useHasMounted } from "@/lib/useHasMounted";
import { VOLUMES, agentVsAutomation, costGuesses, monthlyCostAt } from "@/lib/warmup";
import { useWarmupStore } from "@/lib/warmup-store";

const usd = (n: number) =>
  n === 0 ? "$0" : n < 10 ? `$${n.toFixed(2)}` : `$${Math.round(n).toLocaleString("en-US")}`;
const fmtVolume = (v: number) => (v >= 1_000_000 ? `${v / 1_000_000}M` : `${v / 1_000}k`);

/**
 * Warm-up 2: predict the cost gap, then see it. The ratio and every bar are computed from the same
 * catalog prices the missions use. The volume slider rescales the bars to show how the gap compounds.
 */
export function CostExplorer() {
  const mounted = useHasMounted();
  const guess = useWarmupStore((s) => (mounted ? s.costGuess : null));
  const guessCost = useWarmupStore((s) => s.guessCost);
  const [step, setStep] = useState(2); // index into VOLUMES: 100k by default
  const ratio = agentVsAutomation();
  const volume = VOLUMES[step];
  const costs = TIERS.map((t) => ({ tier: t, cost: monthlyCostAt(t.id, volume) }));
  const max = Math.max(...costs.map((c) => c.cost));

  return (
    <div className="grid gap-5">
      <NexSays
        moment={
          guess === null
            ? { emotion: "think", line: "Guess first. Then we’ll run the numbers." }
            : guess === ratio
              ? { emotion: "surprised", line: `Spot on: ${ratio}×. Most people guess far lower.` }
              : { emotion: "surprised", line: `It’s ${ratio}×, not ${guess}×. That gap is why rungs matter.` }
        }
      />

      <div>
        <p className="font-display text-2xl font-semibold leading-snug">
          Per task, how many times more does an Agent cost than an Automation workflow?
        </p>
        <div role="group" aria-label="Your guess" className="mt-3 flex flex-wrap gap-2">
          {costGuesses().map((g) => (
            <button
              key={g}
              type="button"
              disabled={guess !== null}
              aria-pressed={guess === g}
              onClick={() => guessCost(g)}
              className={clsx(
                "min-h-11 min-w-20 rounded-full border px-5 font-mono text-lg font-semibold transition",
                "enabled:cursor-pointer enabled:hover:-translate-y-0.5 enabled:hover:border-accent",
                guess === g ? "border-accent bg-accent-soft ring-2 ring-inset ring-accent" : "bg-surface",
                guess !== null && g === ratio && guess !== g && "border-dashed border-success"
              )}
            >
              {g}×
            </button>
          ))}
        </div>
      </div>

      {guess !== null && (
        <Reveal tone={guess === ratio ? "good" : "nudge"} title={`${ratio}× more per task`}>
          <p>
            An automation runs a script: about {usd(costPer1000("automation"))} per 1,000 tasks. An agent plans, calls a
            model several times and retries: about {usd(costPer1000("agent"))}. Drag the volume to watch the gap grow.
          </p>

          <div className="mt-3 rounded-xl border bg-surface p-4">
            <label htmlFor="volume" className="flex items-baseline justify-between text-sm font-semibold">
              Tasks per month
              <span className="font-mono text-lg">{fmtVolume(volume)}</span>
            </label>
            <input
              id="volume"
              type="range"
              min={0}
              max={VOLUMES.length - 1}
              step={1}
              value={step}
              onChange={(e) => setStep(Number(e.target.value))}
              aria-valuetext={`${volume.toLocaleString("en-US")} tasks per month`}
              className="mt-2 w-full accent-[color:var(--accent)]"
            />
            <div className="flex justify-between font-mono text-xs text-muted" aria-hidden="true">
              {VOLUMES.map((v) => (
                <span key={v}>{fmtVolume(v)}</span>
              ))}
            </div>

            <figure className="m-0 mt-4">
              <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Monthly running cost by rung (illustrative)
              </figcaption>
              <ul className="grid gap-2">
                {costs.map(({ tier, cost }) => (
                  <li key={tier.id} className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-2 text-sm">
                    <span className="font-semibold">{tier.short}</span>
                    <span className="h-3 rounded-[4px] bg-surface-2">
                      <span
                        className={clsx(
                          "block h-full rounded-[4px] motion-safe:transition-[width] motion-safe:duration-500",
                          TIER_CLASSES[tier.id].solid
                        )}
                        style={{ width: cost === 0 ? 0 : `max(3px, ${(cost / max) * 100}%)` }}
                      />
                    </span>
                    <span className="text-right font-mono tabular-nums">{usd(cost)}</span>
                  </li>
                ))}
              </ul>
            </figure>
          </div>
        </Reveal>
      )}
    </div>
  );
}
