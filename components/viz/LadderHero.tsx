import { clsx } from "clsx";
import { Nex } from "@/components/game/Nex";
import { TIERS, costPer1000 } from "@/lib/catalog";
import { TIER_CLASSES } from "@/lib/theme";

const usd = (n: number) => (n === 0 ? "$0" : n < 1 ? `$${n.toFixed(2)}` : `$${n.toLocaleString("en-US")}`);

/**
 * The ladder as a staircase. Each step is a rung of AI; the label under it is the computed running
 * cost of 1,000 tasks on that rung, so the climb is visibly a cost climb. Nex waits on the first step.
 */
export function LadderHero() {
  return (
    <figure className="m-0">
      <div className="flex items-end gap-1.5 sm:gap-2" aria-hidden="true">
        {TIERS.map((t, i) => (
          <div key={t.id} className="relative flex flex-1 flex-col items-center justify-end">
            {i === 0 && (
              <span className="mb-1 flex flex-col items-center">
                <span className="mb-1 rounded-full bg-foreground px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-background">
                  Start here
                </span>
                <Nex emotion="idea" size={64} />
              </span>
            )}
            <div
              className={clsx("w-full rounded-t-lg border-t-4 bg-surface-2", TIER_CLASSES[t.id].border)}
              style={{ height: `${36 + i * 30}px` }}
            >
              <span className={clsx("mx-auto mt-2 block size-2.5 rounded-full", TIER_CLASSES[t.id].solid)} />
            </div>
          </div>
        ))}
      </div>
      <ol className="mt-2 grid grid-cols-5 gap-1.5 sm:gap-2">
        {TIERS.map((t, i) => (
          <li key={t.id} className="min-w-0 text-center">
            <span className="block text-[0.65rem] font-semibold uppercase tracking-wider text-muted">Rung {i + 1}</span>
            <span className="block truncate text-xs font-bold sm:text-sm">{t.short}</span>
            <span className="block font-mono text-[0.7rem] tabular-nums text-muted sm:text-xs">{usd(costPer1000(t.id))}</span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2 text-center text-xs text-muted">Running cost per 1,000 tasks (illustrative)</figcaption>
    </figure>
  );
}
