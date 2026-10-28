import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import type { CostBreakdown } from "@/lib/types";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

const PARTS = [
  { key: "models", label: "Models", fill: "bg-cost-1" },
  { key: "hosting", label: "Hosting", fill: "bg-cost-2" },
  { key: "addOns", label: "Add-ons", fill: "bg-cost-3" },
] as const;

/**
 * Monthly cost as a stacked bar against the budget line. The scale always leaves room past the budget,
 * so going over is visible as a bar crossing the line, and it is also said in words.
 */
export function CostBar({ cost, budget, compact = false }: { cost: CostBreakdown; budget: number; compact?: boolean }) {
  const scale = Math.max(budget * 1.25, cost.total * 1.05, 1);
  const over = cost.total - budget;
  const pct = Math.round((cost.total / budget) * 100);

  return (
    <figure className="m-0">
      <div className="flex items-baseline justify-between gap-2">
        <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">Est. monthly cost</figcaption>
        <span className={clsx("font-mono font-semibold tabular-nums", compact ? "text-base" : "text-xl")}>{usd(cost.total)}</span>
      </div>

      <div className="relative mt-2 h-3.5 rounded-[4px] bg-surface-2">
        <div className="flex h-full gap-0.5" role="img" aria-label={`${usd(cost.total)} a month, ${pct}% of the ${usd(budget)} budget`}>
          {PARTS.map((p) =>
            cost[p.key] > 0 ? (
              <div
                key={p.key}
                title={`${p.label}: ${usd(cost[p.key])}`}
                className={clsx("h-full rounded-[4px] motion-safe:transition-[width] motion-safe:duration-500", p.fill)}
                style={{ width: `${(cost[p.key] / scale) * 100}%` }}
              />
            ) : null
          )}
        </div>
        <div
          aria-hidden="true"
          className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-foreground"
          style={{ left: `${(budget / scale) * 100}%` }}
        />
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className="flex flex-wrap gap-x-3 gap-y-1 text-muted">
          {PARTS.map((p) => (
            <span key={p.key} className="inline-flex items-center gap-1.5">
              <span className={clsx("size-2.5 rounded-[3px]", p.fill)} aria-hidden="true" />
              {p.label} <span className="font-mono tabular-nums text-foreground">{usd(cost[p.key])}</span>
            </span>
          ))}
        </span>
        <span className={clsx("inline-flex items-center gap-1 font-semibold", over > 0 ? "text-danger" : "text-muted")}>
          {over > 0 && <Icon name="risk" size={13} />}
          {over > 0 ? `Over budget by ${usd(over)}` : `${pct}% of ${usd(budget)} budget`}
        </span>
      </div>
    </figure>
  );
}
