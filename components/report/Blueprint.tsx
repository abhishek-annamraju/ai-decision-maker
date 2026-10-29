"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { LevelBadge } from "@/components/flow/DecisionCard";
import { chosenOption, exactUsd, usageMonthly, usd } from "@/lib/flow/cost";
import {
  DEPLOYMENT_NAMES,
  type PlanResult,
  type ReportResult,
  type StackResult,
} from "@/lib/flow/schema";
import { LEVEL_IDS, LEVELS, usesModel, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";
import { Section } from "@/components/report/Section";

const n = (x: number) => Math.round(x).toLocaleString("en-US");

/** The legend: what each colour on the blueprint means, always with its name. */
function Legend({ levels }: { levels: Level[] }) {
  return (
    <ul
      className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted"
      aria-label="Legend"
    >
      {LEVEL_IDS.filter((l) => levels.includes(l)).map((l) => (
        <li key={l} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={clsx("size-2.5 rounded-full", LEVEL_CLASSES[l].solid)}
          />
          {l === "none" ? "No AI / a person" : LEVELS[l].name}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <Icon name="people" size={12} className="text-foreground" /> Human
        review
      </li>
    </ul>
  );
}

/**
 * "Your AI blueprint": the plan as a connected pipeline, one node per step in the order the work flows,
 * coloured by level. Selecting a node opens its card below (what happens, why this tech, who reviews it,
 * what it costs, and the technical details), one at a time.
 */
export function Blueprint({
  steps,
  levels,
  plan,
  stack,
  picks,
  costs,
  report,
}: {
  steps: { name: string }[];
  levels: Level[];
  plan: PlanResult;
  stack: StackResult;
  picks: Record<number, number>;
  costs: number[];
  report: ReportResult;
}) {
  const first = stack.items.findIndex((it) => usesModel(levels[it.index]));
  const [at, setAt] = useState(Math.max(first, 0));
  const it = stack.items[at];
  const o = chosenOption(it, picks[it.index]);
  const level = levels[it.index];
  const p = plan.steps[it.index];
  const line = report.steps.find((s) => s.index === it.index);
  const review =
    line?.review ||
    (p?.personChecks ? "A person checks the result before it is used." : "");

  return (
    <Section
      id="blueprint"
      eyebrow="The architecture"
      title="Your AI blueprint"
      aside={<Legend levels={levels} />}
    >
      <div className="@container/bp">
        <ol
          className="grid grid-cols-[minmax(0,1fr)] gap-0 @2xl/bp:grid-flow-col @2xl/bp:auto-cols-fr @2xl/bp:grid-cols-none"
          aria-label="Steps in the order the work flows"
        >
          {stack.items.map((x, i) => {
            const l = levels[x.index];
            const on = i === at;
            const checks = !!plan.steps[x.index]?.personChecks;
            const last = i === stack.items.length - 1;
            return (
              <li key={x.index} className="relative min-w-0">
                {/* The connector to the next step: down on narrow screens, across on wide ones. */}
                {!last && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[1.15rem] top-10 bottom-0 w-0.5 bg-border @2xl/bp:left-[calc(50%+1.4rem)] @2xl/bp:right-[calc(-50%+1.4rem)] @2xl/bp:top-[1.15rem] @2xl/bp:bottom-auto @2xl/bp:h-0.5 @2xl/bp:w-auto"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setAt(i)}
                  aria-pressed={on}
                  className={clsx(
                    "group relative flex w-full gap-3 rounded-xl p-1.5 pb-3 text-left transition @2xl/bp:flex-col @2xl/bp:items-center @2xl/bp:text-center",
                    on ? "bg-surface-2/80" : "hover:bg-surface-2/50",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "relative grid size-9 shrink-0 place-items-center rounded-full text-white ring-4 transition",
                      LEVEL_CLASSES[l].solid,
                      on ? "ring-accent/30" : "ring-surface",
                    )}
                  >
                    <Icon
                      name={plan.steps[x.index]?.icon ?? LEVELS[l].icon}
                      size={17}
                      strokeWidth={2.2}
                    />
                    {checks && (
                      <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-surface text-foreground ring-1 ring-border">
                        <Icon name="people" size={10} />
                      </span>
                    )}
                  </span>
                  <span className="grid min-w-0 gap-0.5 leading-tight">
                    <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-muted">
                      {i + 1} · {l === "none" ? "No AI" : LEVELS[l].name}
                    </span>
                    <span className="line-clamp-2 text-sm font-semibold">
                      {steps[x.index]?.name}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {chosenOption(x, picks[x.index]).model}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {usd(costs[i])}/mo
                    </span>
                    {checks && (
                      <span className="sr-only">
                        A person reviews this step.
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <article
        aria-live="polite"
        className={clsx(
          "mt-2 rounded-2xl border-2 bg-surface p-4",
          LEVEL_CLASSES[level].border,
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Step {at + 1}
            </p>
            <h4 className="font-display text-base font-semibold leading-tight">
              {steps[it.index]?.name}
            </h4>
          </div>
          <LevelBadge level={level} tag={p?.tag} size="md" />
        </div>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              What happens
            </dt>
            <dd className="mt-0.5">{line?.what || p?.why}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Why this tech
            </dt>
            <dd className="mt-0.5">
              <span className="font-semibold">{o.model}</span>. {o.why}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Human review
            </dt>
            <dd className="mt-0.5 flex items-start gap-1.5">
              <Icon
                name={review ? "people" : "check"}
                size={14}
                className="mt-0.5 shrink-0"
              />
              {review || "None needed: the result is exact or routine."}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
              Cost, estimated
            </dt>
            <dd className="mt-0.5">
              <span className="font-mono text-base font-semibold tabular-nums">
                {usd(costs[at])}
              </span>{" "}
              a month
              {o.usdPerMonthFixed > 0 && (
                <span className="block text-xs text-muted">
                  incl. {usd(o.usdPerMonthFixed)} infrastructure
                </span>
              )}
            </dd>
          </div>
        </dl>
        <details className="group mt-3 rounded-xl bg-surface-2/60 px-3 py-2 text-sm">
          <summary className="cursor-pointer list-none font-semibold text-accent [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1">
              Technical details{" "}
              <Icon
                name="arrow"
                size={13}
                className="rotate-90 transition-transform group-open:-rotate-90"
              />
            </span>
          </summary>
          <dl className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {[
              ["Tool or model", `${o.model} (${o.kind})`],
              ["Runs on", o.hosting],
              ["Deployment", DEPLOYMENT_NAMES[o.deployment] ?? o.deployment],
              [
                "Build",
                o.build === "ready"
                  ? "Ready-made: configure an existing product or API"
                  : "Custom: code your team writes and maintains",
              ],
              ["When to use what", o.when],
              ["Volume", `${n(o.runsPerMonth)} runs a month`],
              ...(o.inputTokens || o.outputTokens
                ? [
                    [
                      "Tokens per run",
                      `${n(o.inputTokens)} in, ${n(o.outputTokens)} out at $${o.usdPerMillionInput}/$${o.usdPerMillionOutput} per million`,
                    ],
                  ]
                : []),
              ["Usage cost", `${exactUsd(usageMonthly(o))} a month`],
              ...(o.usdPerMonthFixed > 0
                ? [
                    [
                      "Infrastructure",
                      `${usd(o.usdPerMonthFixed)} a month: ${o.infraNote}`,
                    ],
                  ]
                : []),
              ["Price source", o.priceNote],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      </article>
    </Section>
  );
}
