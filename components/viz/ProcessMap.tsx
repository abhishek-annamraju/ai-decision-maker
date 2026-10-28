import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { TIERS, TIER_INDEX } from "@/lib/catalog";
import { TIER_CLASSES } from "@/lib/theme";
import type { Mission, Run } from "@/lib/types";

/**
 * The idea as a pipeline: one node per step, coloured by the rung it landed on. Undecided steps are
 * dashed; the current one is ringed. Tier names are always written out, so colour is never the only cue.
 * Scrolls sideways inside itself on narrow screens rather than squashing the nodes.
 */
export function ProcessMap({
  mission,
  run,
  current,
  className,
}: {
  mission: Mission;
  run: Run;
  current?: number;
  className?: string;
}) {
  return (
    <div className={clsx("-mx-1 overflow-x-auto px-1 pb-1", className)}>
      <ol aria-label="Process map" className="flex w-full items-stretch gap-1" style={{ minWidth: mission.steps.length * 128 }}>
        {mission.steps.map((s, i) => {
          const t = run.stepTiers[s.id];
          const isCurrent = current === i;
          return (
            <li key={s.id} className="flex min-w-0 flex-1 items-stretch gap-1">
              <div
                aria-current={isCurrent ? "step" : undefined}
                className={clsx(
                  "flex h-full min-w-0 flex-1 flex-col gap-1.5 rounded-xl border bg-surface p-2.5 text-left",
                  !t && "border-dashed",
                  isCurrent && "ring-2 ring-accent"
                )}
              >
                <span className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-wider text-muted">
                  Step {i + 1}
                </span>
                <span className="line-clamp-2 text-xs font-semibold leading-tight">{s.name}</span>
                <span className="mt-auto flex items-center gap-1.5 text-[0.7rem] font-semibold">
                  {t ? (
                    <>
                      <span className={clsx("h-2 w-5 rounded-full", TIER_CLASSES[t].solid)} aria-hidden="true" />
                      {TIERS[TIER_INDEX[t]].short}
                    </>
                  ) : (
                    <span className="text-muted">{isCurrent ? "Deciding…" : "To decide"}</span>
                  )}
                </span>
              </div>
              {i < mission.steps.length - 1 && <Icon name="arrow" size={14} className="shrink-0 self-center text-muted" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
