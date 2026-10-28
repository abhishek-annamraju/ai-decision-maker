import { clsx } from "clsx";
import { TIERS } from "@/lib/catalog";
import { TIER_CLASSES } from "@/lib/theme";
import type { Mission, Run } from "@/lib/types";

/**
 * Part-to-whole: how many steps landed on each rung. A stacked bar in ladder order with 2px gaps,
 * direct labels under each segment and a hover title, so the split reads without the legend.
 */
export function TierMix({ mission, run }: { mission: Mission; run: Run }) {
  const total = mission.steps.length;
  const counts = TIERS.map((t) => ({
    tier: t,
    n: mission.steps.filter((s) => run.stepTiers[s.id] === t.id).length,
  })).filter((c) => c.n > 0);

  return (
    <figure className="m-0">
      <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">AI mix across {total} steps</figcaption>
      <div className="flex h-4 gap-0.5" role="img" aria-label={counts.map((c) => `${c.tier.name}: ${c.n}`).join(", ")}>
        {counts.map((c) => (
          <div
            key={c.tier.id}
            title={`${c.tier.name}: ${c.n} of ${total} steps`}
            className={clsx("h-full rounded-[4px] motion-safe:transition-[flex-grow] motion-safe:duration-500", TIER_CLASSES[c.tier.id].solid)}
            style={{ flexGrow: c.n, flexBasis: 0 }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex gap-0.5 text-xs">
        {counts.map((c) => (
          <div key={c.tier.id} className="min-w-0" style={{ flexGrow: c.n, flexBasis: 0 }}>
            <span className="block truncate font-semibold">{c.tier.short}</span>
            <span className="text-muted tabular-nums">
              {c.n} step{c.n === 1 ? "" : "s"}
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}
