import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { METERS } from "@/lib/catalog";
import { meterStatus } from "@/lib/engine";
import { STATUS_CLASSES } from "@/lib/theme";
import type { MeterId } from "@/lib/types";

const usd = (n: number) => `$${Math.abs(n).toLocaleString("en-US")}`;

/**
 * What one choice did: each meter that moved, as a before → after track (a hollow tick for before, the
 * bar for after), plus the change in monthly cost. Direction is written as "better"/"worse", not left
 * to colour.
 */
export function ImpactStrip({
  before,
  after,
  costBefore,
  costAfter,
}: {
  before: Record<MeterId, number>;
  after: Record<MeterId, number>;
  costBefore: number;
  costAfter: number;
}) {
  const moved = METERS.filter((m) => after[m.id] !== before[m.id]);
  const costDelta = costAfter - costBefore;
  if (moved.length === 0 && costDelta === 0) {
    return <p className="text-sm text-muted">No change to the meters or the cost.</p>;
  }

  return (
    <div className="grid gap-2 rounded-xl border bg-surface p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">What this changed</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {moved.map((m) => {
          const b = before[m.id];
          const a = after[m.id];
          const better = m.higherIsBetter ? a > b : a < b;
          const s = STATUS_CLASSES[meterStatus(m.id, a)];
          return (
            <li key={m.id} className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 text-sm">
              <Icon name={m.id} size={16} className="text-muted" />
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{m.name}</span>
                <span className="font-mono text-xs tabular-nums">
                  {b} → {a}{" "}
                  <span className={clsx("font-sans font-semibold", better ? "text-success" : "text-danger")}>
                    {better ? "better" : "worse"}
                  </span>
                </span>
              </span>
              <span />
              <span className="relative h-1.5 rounded-full bg-surface-2">
                <span
                  className={clsx("absolute inset-y-0 left-0 rounded-full motion-safe:transition-[width] motion-safe:duration-500", s.solid)}
                  style={{ width: `${a}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full border border-foreground/60 bg-surface"
                  style={{ left: `${b}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {costDelta !== 0 && (
        <p className="flex items-center gap-2 border-t pt-2 text-sm">
          <Icon name="coins" size={16} className="text-muted" />
          Monthly cost{" "}
          <span className="font-mono tabular-nums">
            {usd(costBefore)} → {usd(costAfter)}
          </span>
          <span className={clsx("font-semibold", costDelta > 0 ? "text-danger" : "text-success")}>
            {costDelta > 0 ? `+${usd(costDelta)}` : `−${usd(costDelta)}`}
          </span>
        </p>
      )}
    </div>
  );
}
