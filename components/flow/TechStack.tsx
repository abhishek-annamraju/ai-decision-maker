"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Actions, Stage } from "@/components/ui/Stage";
import { LevelPill } from "@/components/flow/LevelPill";
import { Sources } from "@/components/flow/Sources";
import { budgetFit, stackCost, usd } from "@/lib/flow/cost";
import type { StackItem, StackResult } from "@/lib/flow/schema";
import type { Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

const n = (x: number) => Math.round(x).toLocaleString("en-US");

/** The arithmetic behind one step's cost, in words. */
function working(it: StackItem, monthly: number): string {
  const parts: string[] = [];
  if (it.inputTokens > 0) parts.push(`${n(it.inputTokens)} input tokens × $${it.usdPerMillionInput} per million`);
  if (it.outputTokens > 0) parts.push(`${n(it.outputTokens)} output tokens × $${it.usdPerMillionOutput} per million`);
  if (it.usdPerRunOther > 0) parts.push(`$${it.usdPerRunOther} per run`);
  return `${n(it.runsPerMonth)} runs a month × (${parts.join(" + ") || "$0"}) = ${usd(monthly)} a month`;
}

/**
 * Step 5: for each step that needs a model, what to use, where it runs and when to switch; how the
 * steps run together; and the monthly cost, computed here from the agent's inputs and set against
 * the user's budget.
 */
export function TechStack({
  names,
  levels,
  stack,
  budgetLabel,
  cap,
  markdown,
}: {
  names: string[];
  levels: Level[];
  stack: StackResult;
  budgetLabel: string;
  cap: number | null;
  markdown: () => string;
}) {
  const cost = stackCost(stack);
  const fit = budgetFit(cost.total, cap);
  const scale = Math.max(cost.total, cap ?? 0, 1) * 1.08;
  const [copied, setCopied] = useState(false);

  return (
    <Stage>
      <NexSays
        moment={
          fit && !fit.fits
            ? { emotion: "surprised", line: "This runs over your budget. The biggest cost is the first place to look." }
            : { emotion: "star", line: stack.summary }
        }
        glow
        className="mb-4"
      />

      {/* The budget: total against the ceiling, one segment per cost. */}
      <section aria-labelledby="cost-title" className="rounded-2xl border bg-surface-2/60 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="cost-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
            Estimated running cost
          </h2>
          <p className="font-mono text-2xl font-semibold tabular-nums">
            {usd(cost.total)}
            <span className="text-sm font-normal text-muted"> / month</span>
          </p>
        </div>
        <div className="relative mt-2 h-3 rounded-[4px] bg-surface">
          <div className="flex h-full gap-0.5" role="img" aria-label={`${usd(cost.total)} a month${cap ? ` against a ${usd(cap)} budget` : ""}`}>
            {stack.items.map((it, i) =>
              cost.items[i] > 0 ? (
                <div
                  key={it.index}
                  title={`${names[it.index]}: ${usd(cost.items[i])}`}
                  className={clsx("h-full rounded-[4px]", LEVEL_CLASSES[levels[it.index]].solid)}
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
          {fit
            ? fit.fits
              ? `Fits your budget (${budgetLabel})`
              : `Over your budget (${budgetLabel}) by ${usd(cost.total - cap!)}`
            : `Your budget: ${budgetLabel}`}
        </p>
      </section>

      <ol className="mt-4 grid gap-2.5">
        {stack.items.map((it, i) => (
          <li key={it.index} className="rounded-xl border bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="text-sm font-semibold">{names[it.index]}</h3>
              <LevelPill level={levels[it.index]} />
            </div>
            <dl className="mt-2 grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">Use</dt>
              <dd className="font-semibold">
                {it.model} <span className="font-normal text-muted">· {it.kind}</span>
              </dd>
              <dt className="text-muted">Runs on</dt>
              <dd>{it.hosting}</dd>
              <dt className="text-muted">When</dt>
              <dd>{it.when}</dd>
            </dl>
            <p className="mt-1.5 text-sm text-muted">{it.why}</p>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer">
                <span className="font-mono font-semibold tabular-nums">{usd(cost.items[i])}</span> a month
                <span className="text-muted"> · how we got this</span>
              </summary>
              <p className="mt-1 text-muted">{working(it, cost.items[i])}</p>
              <p className="text-xs text-muted">Price: {it.priceNote}</p>
            </details>
          </li>
        ))}
      </ol>

      <section aria-labelledby="glue-title" className="mt-4 rounded-xl border border-dashed p-3.5">
        <h3 id="glue-title" className="text-sm font-semibold">
          How it all runs together
        </h3>
        <p className="mt-1 text-sm">{stack.glue.pattern}</p>
        <p className="mt-1 text-sm">
          <span className="text-muted">Tools:</span> {stack.glue.tools}
        </p>
        <p className="mt-1 text-sm text-muted">{stack.glue.why}</p>
        {stack.fixedCosts.length > 0 && (
          <ul className="mt-2 grid gap-1 text-sm">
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
      <p className="mt-3 text-xs text-muted">Estimates from list prices. Check them before buying.</p>

      <Actions>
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
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition hover:border-accent">
          Check another idea
        </Link>
      </Actions>
      <span role="status" className="sr-only">
        {copied ? "Plan copied to the clipboard" : ""}
      </span>
    </Stage>
  );
}
