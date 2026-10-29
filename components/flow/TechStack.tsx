"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { DecisionCard, DecisionGrid, ToolBadge, WhyPanel } from "@/components/flow/DecisionCard";
import { Sources } from "@/components/flow/Sources";
import { cardContext } from "@/lib/flow/context";
import { budgetFit, chosenIndex, exactUsd, optionMonthly, stackCost, usageMonthly, usd } from "@/lib/flow/cost";
import { FACTORS, type Fact } from "@/lib/flow/questions";
import { DEPLOYMENT_NAMES, type ChatChange, type PlanResult, type StackOption, type StackResult } from "@/lib/flow/schema";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

const STARTERS = ["Why this tool?", "Can we make it cheaper?", "Switch to another provider"];
const n = (x: number) => Math.round(x).toLocaleString("en-US");

/** The arithmetic behind one option's cost, in words, with enough precision that tiny costs show. */
function working(o: StackOption): string {
  const parts: string[] = [];
  if (o.inputTokens > 0) parts.push(`${n(o.inputTokens)} input tokens × $${o.usdPerMillionInput} per million`);
  if (o.outputTokens > 0) parts.push(`${n(o.outputTokens)} output tokens × $${o.usdPerMillionOutput} per million`);
  if (o.usdPerRunOther > 0) parts.push(`$${o.usdPerRunOther} per run`);
  const infra = o.usdPerMonthFixed > 0 ? ` + ${usd(o.usdPerMonthFixed)} infrastructure (${o.infraNote || "fixed"})` : "";
  if (parts.length === 0) return o.usdPerMonthFixed > 0 ? `No per-run price${infra} = ${usd(optionMonthly(o))} a month` : "No running cost per run.";
  const usage = usageMonthly(o);
  const usageText = `${n(o.runsPerMonth)} runs a month × (${parts.join(" + ")}) = ${exactUsd(usage)}${usage > 0 && usage < 0.01 ? ", under a cent" : ""}`;
  return infra ? `${usageText}${infra} = ${usd(optionMonthly(o))} a month` : `${usageText} a month`;
}

/** Where an option runs and whether it is bought or built, as two small tags. */
function RunsTags({ o }: { o: StackOption }) {
  return (
    <span className="flex flex-wrap gap-1">
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium">
        <Icon name={o.deployment === "self-hosted" || o.deployment === "private" ? "lock" : "cloud"} size={10} /> {DEPLOYMENT_NAMES[o.deployment] ?? o.deployment}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[0.7rem] font-medium">
        <Icon name={o.build === "ready" ? "box" : "wrench"} size={10} /> {o.build === "ready" ? "Ready-made" : "Custom build"}
      </span>
    </span>
  );
}

/**
 * Step 5: a grid of cards, one per sub-step, each showing the tool in use and its monthly cost. Opening
 * a card shows the top options (up to three, Nex's recommendation marked) with their costs, and how the
 * chosen one runs and what it costs, worked out. The total is set against the user's budget.
 */
export function TechStack({
  idea,
  title,
  steps,
  plan,
  levels,
  stack,
  picks,
  changes,
  facts,
  budgetLabel,
  cap,
  onReport,
  onPick,
  onNewTool,
  markdown,
}: {
  idea: string;
  title: string;
  steps: { name: string; detail: string }[];
  plan: PlanResult;
  levels: Level[];
  stack: StackResult;
  picks: Record<number, number>;
  changes: Record<string, string>;
  facts: Fact[];
  budgetLabel: string;
  cap: number | null;
  onPick: (index: number, option: number) => void;
  onNewTool: (index: number, option: StackOption, note: string) => void;
  markdown: () => string;
  onReport: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const cost = stackCost(stack, picks);
  const fit = budgetFit(cost.total, cap);
  const scale = Math.max(cost.total, cap ?? 0, 1) * 1.08;
  const [copied, setCopied] = useState(false);

  return (
    <section aria-labelledby="stack-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="grid grid-cols-[minmax(0,1fr)] items-end gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 5 of 6 · Tech stack</p>
          <h2 id="stack-title" className="mt-1 text-balance font-display text-lg font-semibold leading-tight sm:text-xl">
            Your tech stack, <span className="marker">about {usd(cost.total)} a month.</span>
          </h2>
          <p className="mt-1 text-sm text-muted">Open a card to compare the top options or ask Nex to switch.</p>
        </div>

        {/* The budget: total against the ceiling, one segment per cost. */}
        <section aria-labelledby="cost-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="cost-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
              Estimated running cost
            </h3>
            <p className="font-mono text-xl font-semibold tabular-nums">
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
            {fit ? (fit.fits ? `Fits your budget (${budgetLabel})` : `Over your budget (${budgetLabel}) by ${usd(cost.total - cap!)}`) : `Your budget: ${budgetLabel}`}
          </p>
        </section>
      </header>

      <DecisionGrid label="Sub-steps and their tools">
        {stack.items.map((it, i) => {
          const step = steps[it.index];
          const p = plan.steps[it.index];
          if (!step || !p) return null;
          const level = levels[it.index];
          const k = chosenIndex(it, picks[it.index]);
          const o = it.options[k];
          return (
            <DecisionCard
              key={it.index}
              n={it.index + 1}
              level={level}
              icon={p.icon}
              title={step.name}
              line={`${LEVELS[level].name} · ${DEPLOYMENT_NAMES[o.deployment] ?? o.hosting}${o.usdPerMonthFixed > 0 ? ` · incl. ${usd(o.usdPerMonthFixed)} infra` : ""}`}
              meta={`${usd(cost.items[i])}/mo`}
              badge={<ToolBadge level={level} name={o.model} kind={o.kind} />}
              changed={k !== it.recommended ? (changes[`stack:${it.index}`] ?? `Nex recommended ${it.options[it.recommended]?.model}`) : undefined}
              open={open === it.index}
              onToggle={() => setOpen(open === it.index ? null : it.index)}
              ask={{
                idea,
                title,
                mode: "stack",
                context: cardContext({ mode: "stack", step, plan: p, level, facts, option: o, others: it.options.filter((_, j) => j !== k) }),
                starters: STARTERS,
                onApply: (c: ChatChange) => c.tool && onNewTool(it.index, c.tool, c.summary),
              }}
            >
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Top options</legend>
                  <div className="grid gap-2">
                    {it.options.map((x, j) => {
                      const on = j === k;
                      return (
                        <label
                          key={`${j}-${x.model}`}
                          className={clsx(
                            "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-2.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                            on ? "border-accent bg-accent-soft/60" : "border-border bg-surface hover:border-accent/50"
                          )}
                        >
                          <input type="radio" name={`tool-${it.index}`} checked={on} onChange={() => onPick(it.index, j)} className="sr-only" />
                          <span aria-hidden="true" className={clsx("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-2", on ? "border-accent" : "border-border")}>
                            {on && <span className="size-2 rounded-full bg-accent" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold">{x.model}</span>
                              {j === it.recommended && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-accent-contrast">
                                  <Icon name="star" size={10} /> Nex recommends
                                </span>
                              )}
                            </span>
                            <span className="block text-xs text-muted">
                              {x.kind} · {x.hosting}
                            </span>
                            <span className="mt-1 block">
                              <RunsTags o={x} />
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">{usd(optionMonthly(x))}/mo</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="grid content-start gap-3">
                  <WhyPanel level={level} title={`Why ${o.model}`}>
                    {o.why}
                    <span className="mt-1.5 block text-xs text-muted">
                      <span className="font-semibold text-foreground/80">When:</span> {o.when}
                    </span>
                  </WhyPanel>
                  <div className="rounded-xl border bg-background/70 p-3 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">How the cost is worked out</p>
                    <p className="mt-1">{working(o)}</p>
                    <p className="mt-1 text-xs text-muted">Price: {o.priceNote}</p>
                  </div>
                </div>
              </div>
            </DecisionCard>
          );
        })}
      </DecisionGrid>

      <section aria-labelledby="glue-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <h3 id="glue-title" className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="link" size={16} className="text-accent" /> How it all runs together
        </h3>
        <p className="mt-1 text-sm">
          {stack.glue.pattern} <span className="text-muted">Tools: {stack.glue.tools}. {stack.glue.why}</span>
        </p>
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

      {stack.compliance?.length > 0 && (
        <section aria-labelledby="rules-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="rules-title" className="flex items-center gap-2 text-sm font-semibold">
              <Icon name="clipboard" size={16} className="text-accent" /> Compliance to plan for
            </h3>
            <span className="text-xs text-muted">Likely to apply. Confirm with legal; not legal advice.</span>
          </div>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {stack.compliance.map((c) => (
              <li key={c.name} className="grid content-start gap-1 rounded-xl border bg-background/70 p-3 text-sm">
                <p className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{c.name}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[0.7rem] text-muted">
                    <Icon name={FACTORS[c.lever]?.icon ?? "clipboard"} size={10} /> {FACTORS[c.lever]?.name}
                  </span>
                </p>
                <p className="text-xs text-foreground/80">{c.applies}</p>
                <p className="text-xs">
                  <span className="font-semibold text-accent-2">Do: </span>
                  {c.action}
                </p>
                {c.steps.length > 0 && (
                  <p className="text-[0.7rem] text-muted">Steps {c.steps.map((i) => i + 1).join(", ")}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sources sources={stack.sources} />

      <div className="no-print flex flex-wrap items-center gap-2.5">
        <Button onClick={onReport}>
          <Icon name="document" size={15} /> Generate the report
        </Button>
        <Button
          variant="secondary"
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
        <span className="text-xs text-muted">Estimates from list prices for comparing options. Check them before buying.</span>
      </div>
      <span role="status" className="sr-only">
        {copied ? "Plan copied to the clipboard" : ""}
      </span>
    </section>
  );
}
