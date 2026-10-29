"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Sources } from "@/components/flow/Sources";
import { StepCard, StepList } from "@/components/flow/StepCard";
import { cardContext } from "@/lib/flow/context";
import { budgetFit, stackCost, usd } from "@/lib/flow/cost";
import type { Fact } from "@/lib/flow/questions";
import type { PlanResult, StackItem, StackResult } from "@/lib/flow/schema";
import { LEVEL_CLASSES } from "@/lib/theme";

const STARTERS = ["Why this tool?", "Can we make it cheaper?", "What are the alternatives?"];
const n = (x: number) => Math.round(x).toLocaleString("en-US");

/** The arithmetic behind one step's cost, in words. */
function working(it: StackItem, monthly: number): string {
  const parts: string[] = [];
  if (it.inputTokens > 0) parts.push(`${n(it.inputTokens)} input tokens × $${it.usdPerMillionInput} per million`);
  if (it.outputTokens > 0) parts.push(`${n(it.outputTokens)} output tokens × $${it.usdPerMillionOutput} per million`);
  if (it.usdPerRunOther > 0) parts.push(`$${it.usdPerRunOther} per run`);
  if (parts.length === 0) return "No running cost per run.";
  return `${n(it.runsPerMonth)} runs a month × (${parts.join(" + ")}) = ${usd(monthly)} a month`;
}

/**
 * Step 5: every sub-step's tool, service or model, where it runs, what to use when, and its cost,
 * computed here from the agent's inputs and set against the user's budget; then how the steps run
 * together.
 */
export function TechStack({
  idea,
  title,
  steps,
  plan,
  stack,
  facts,
  budgetLabel,
  cap,
  markdown,
}: {
  idea: string;
  title: string;
  steps: { name: string; detail: string }[];
  plan: PlanResult;
  stack: StackResult;
  facts: Fact[];
  budgetLabel: string;
  cap: number | null;
  markdown: () => string;
}) {
  const cost = stackCost(stack);
  const fit = budgetFit(cost.total, cap);
  const scale = Math.max(cost.total, cap ?? 0, 1) * 1.08;
  const [copied, setCopied] = useState(false);

  return (
    <section aria-labelledby="stack-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="grid grid-cols-[minmax(0,1fr)] items-end gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 5 of 5 · Tech stack</p>
          <h2 id="stack-title" className="mt-1 text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
            Your tech stack, <span className="marker">about {usd(cost.total)} a month.</span>
          </h2>
        </div>

        {/* The budget: total against the ceiling, one segment per cost. */}
        <section aria-labelledby="cost-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="cost-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
              Estimated running cost
            </h3>
            <p className="font-mono text-2xl font-semibold tabular-nums">
              {usd(cost.total)}
              <span className="text-sm font-normal text-muted"> / month</span>
            </p>
          </div>
          <div className="relative mt-2 h-3 rounded-[4px] bg-surface-2">
            <div className="flex h-full gap-0.5" role="img" aria-label={`${usd(cost.total)} a month${cap ? ` against a ${usd(cap)} budget` : ""}`}>
              {stack.items.map((it, i) =>
                cost.items[i] > 0 ? (
                  <div
                    key={it.index}
                    title={`${steps[it.index]?.name}: ${usd(cost.items[i])}`}
                    className={clsx("h-full rounded-[4px]", LEVEL_CLASSES[plan.steps[it.index].level].solid)}
                    style={{ width: `${(cost.items[i] / scale) * 100}%` }}
                  />
                ) : null
              )}
              {cost.fixed > 0 && (
                <div title={`Fixed costs: ${usd(cost.fixed)}`} className="h-full rounded-[4px] bg-cost-3" style={{ width: `${(cost.fixed / scale) * 100}%` }} />
              )}
            </div>
            {cap !== null && (
              <div aria-hidden="true" className="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-foreground" style={{ left: `${(cap / scale) * 100}%` }} />
            )}
          </div>
          <p className={clsx("mt-2 inline-flex items-center gap-1 text-sm font-semibold", fit ? (fit.fits ? "text-success" : "text-danger") : "text-muted")}>
            {fit && <Icon name={fit.fits ? "check" : "risk"} size={14} />}
            {fit ? (fit.fits ? `Fits your budget (${budgetLabel})` : `Over your budget (${budgetLabel}) by ${usd(cost.total - cap!)}`) : `Your budget: ${budgetLabel}`}
          </p>
        </section>
      </header>

      <StepList label="Sub-steps and their tools">
        {stack.items.map((it, i) => {
          const step = steps[it.index];
          const p = plan.steps[it.index];
          if (!step || !p) return null;
          return (
            <StepCard
              key={it.index}
              n={it.index + 1}
              level={p.level}
              icon={p.icon}
              title={step.name}
              detail={step.detail}
              tag={p.tag}
              whyTitle={`Why ${it.model}?`}
              why={it.why}
              aside={
                <dl className="grid h-full gap-2 rounded-xl border bg-background/70 p-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted">{p.level === "none" || p.level === "automation" ? "Tool" : "Model"}</dt>
                    <dd className="font-semibold leading-snug">
                      {it.model}
                      <span className="block text-xs font-normal text-muted">{it.kind}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Est. cost</dt>
                    <dd>
                      <details>
                        <summary className="cursor-pointer">
                          <span className="font-mono font-semibold tabular-nums">{usd(cost.items[i])}</span> / month
                          <span className="ml-1 text-xs text-muted">how?</span>
                        </summary>
                        <p className="mt-1 text-xs text-muted">{working(it, cost.items[i])}</p>
                        <p className="text-xs text-muted">Price: {it.priceNote}</p>
                      </details>
                    </dd>
                  </div>
                </dl>
              }
              ask={{ idea, title, context: cardContext(step, p, facts, it), starters: STARTERS }}
            >
              <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
                <dt className="text-muted">Runs on</dt>
                <dd>{it.hosting}</dd>
                <dt className="text-muted">When</dt>
                <dd>{it.when}</dd>
              </dl>
            </StepCard>
          );
        })}
      </StepList>

      <section aria-labelledby="glue-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <h3 id="glue-title" className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="link" size={16} className="text-accent" /> How it all runs together
        </h3>
        <p className="mt-1 text-sm">{stack.glue.pattern}</p>
        <p className="mt-1 text-sm">
          <span className="text-muted">Tools:</span> {stack.glue.tools}
        </p>
        <p className="mt-1 text-sm text-muted">{stack.glue.why}</p>
        {stack.fixedCosts.length > 0 && (
          <ul className="mt-2 grid gap-1 border-t pt-2 text-sm">
            {stack.fixedCosts.map((f) => (
              <li key={f.item} className="flex flex-wrap justify-between gap-x-3">
                <span>
                  {f.item} <span className="text-muted">· {f.why}</span>
                </span>
                <span className="font-mono tabular-nums">{usd(f.usdPerMonth)} / month</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sources sources={stack.sources} />
      <p className="text-xs text-muted">
        Estimates from list prices for comparing options. Check them before buying.
      </p>

      <div className="no-print flex flex-wrap gap-2.5">
        <Button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(markdown());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* clipboard blocked: nothing to do */
            }
          }}
        >
          <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? "Copied" : "Copy the plan"}
        </Button>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border bg-surface/90 px-5 text-sm font-semibold transition hover:border-accent">
          Check another idea
        </Link>
      </div>
      <span role="status" className="sr-only">
        {copied ? "Plan copied to the clipboard" : ""}
      </span>
    </section>
  );
}
