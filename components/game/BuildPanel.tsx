import { clsx } from "clsx";
import { DEFAULT_MODEL, ENVS, MODELS, TIERS, TIER_INDEX } from "@/lib/catalog";
import { ctxOf, monthlyCost, noModelSteps, usesGenAI, usesModels } from "@/lib/engine";
import { TIER_CLASSES } from "@/lib/theme";
import type { Mission, Run } from "@/lib/types";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

function Slot({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[0.7rem] font-bold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="m-0">{children}</dd>
    </div>
  );
}

/** The live build: what the player has assembled so far and what it costs. */
export function BuildPanel({ mission, run }: { mission: Mission; run: Run }) {
  const cost = monthlyCost(mission, run);
  const ctx = ctxOf(run);
  const allDecided = mission.steps.every((s) => run.stepTiers[s.id]);
  const over = cost.total > mission.budgetMonthly;

  return (
    <section aria-label="Your build" className="rounded-2xl border bg-surface p-4 text-sm">
      <h2 className="mb-2.5 font-bold">Your build</h2>

      <ol className="grid gap-1.5">
        {mission.steps.map((s) => {
          const t = run.stepTiers[s.id];
          return (
            <li key={s.id} className="grid grid-cols-[1fr_auto_3.5rem] items-center gap-2">
              <span className="truncate">{s.name}</span>
              <span className="inline-flex gap-0.5" aria-label={t ? `Approach: ${TIERS[TIER_INDEX[t]].name}` : "Not decided"}>
                {TIERS.map((tier) => (
                  <span
                    key={tier.id}
                    title={tier.name}
                    className={clsx(
                      "size-2.5 rounded-[3px] border",
                      t === tier.id ? clsx(TIER_CLASSES[tier.id].solid, TIER_CLASSES[tier.id].border) : "bg-surface-2"
                    )}
                  />
                ))}
              </span>
              <span className="text-right text-xs font-semibold text-muted">{t ? TIERS[TIER_INDEX[t]].short : "—"}</span>
            </li>
          );
        })}
      </ol>
      {allDecided && (
        <p className="mt-2.5 text-success">
          <strong>{noModelSteps(mission, run)}</strong> of {mission.steps.length} steps need no model
        </p>
      )}

      <dl className="mt-3.5 grid gap-2">
        <Slot label="Model">
          {run.build.model ? (
            MODELS[run.build.model].name
          ) : usesGenAI(ctx) ? (
            <span className="text-muted">Not chosen; cost assumes {MODELS[DEFAULT_MODEL].name.toLowerCase()}</span>
          ) : (
            <span className="text-muted">{allDecided ? "Not needed" : "Not chosen"}</span>
          )}
        </Slot>
        <Slot label="Runs in">
          {run.build.env ? (
            ENVS[run.build.env].name
          ) : (
            <span className="text-muted">{allDecided && !usesModels(ctx) ? "Not needed" : "Not chosen"}</span>
          )}
        </Slot>
        <Slot label="Region">{run.build.region ?? <span className="text-muted">—</span>}</Slot>
        <Slot label="Guardrails">
          {run.build.guardrails.length ? (
            <ul className="mt-0.5 flex flex-wrap gap-1">
              {run.build.guardrails.map((g) => (
                <li key={g} className="rounded-full border bg-surface-2 px-2 py-0.5 text-xs">
                  {g}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted">None yet</span>
          )}
        </Slot>
      </dl>

      <div className={clsx("mt-3.5 rounded-xl bg-surface-2 p-3", over && "ring-2 ring-danger")}>
        <div className="flex items-baseline justify-between">
          <span>Est. monthly cost</span>
          <strong className="text-xl tabular-nums">{usd(cost.total)}</strong>
        </div>
        <div className="tabular-nums text-muted">
          Budget {usd(mission.budgetMonthly)}
          {over && <span className="font-bold text-danger"> · over budget</span>}
        </div>
        <div className="tabular-nums text-muted">
          Models {usd(cost.models)} · Hosting {usd(cost.hosting)} · Add-ons {usd(cost.addOns)}
        </div>
      </div>
    </section>
  );
}
