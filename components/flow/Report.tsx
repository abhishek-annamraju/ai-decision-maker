"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { motion, useReducedMotion } from "framer-motion";
import { NexSays } from "@/components/nex/Nex";
import { Blueprint } from "@/components/report/Blueprint";
import { FactorMap } from "@/components/report/FactorMap";
import { Section } from "@/components/report/Section";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { budgetFit, chosenOption, hastyCost, stackCost, usd } from "@/lib/flow/cost";
import type { PlanResult, ReportResult, StackResult, Verdict } from "@/lib/flow/schema";
import { usesModel, type Level } from "@/lib/levels";

const VERDICTS: Record<Verdict, { label: string; icon: IconName; tone: string }> = {
  pilot: { label: "Ready to pilot", icon: "check", tone: "bg-[var(--success-soft)] text-success border-success/30" },
  safeguards: { label: "Pilot with safeguards", icon: "risk", tone: "bg-accent-2-soft text-accent-2 border-accent-2/30" },
  rethink: { label: "Rethink before building", icon: "redo", tone: "bg-[var(--warning-soft)] text-warning border-warning/30" },
  "no-ai": { label: "No AI needed", icon: "check", tone: "bg-[var(--success-soft)] text-success border-success/30" },
};

const BETTER = {
  nex: { label: "Nex’s plan wins", icon: "check", tone: "text-success" },
  hasty: { label: "AI everywhere wins", icon: "arrow", tone: "text-warning" },
  same: { label: "About even", icon: "scale", tone: "text-muted" },
} as const;

/** A headline figure in the verdict. */
function Stat({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl border bg-surface p-3">
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="block font-mono text-xl font-semibold leading-none tabular-nums">{value}</span>
        <span className={clsx("mt-1 block text-xs", tone ?? "text-muted")}>{sub}</span>
      </dd>
    </div>
  );
}

/**
 * Step 6: the decision report. The verdict and the AI blueprint lead; then the price of the same work
 * with AI everywhere, the factors behind the plan, the trade-offs, what to settle before shipping and a
 * proposed first 30 days. Every figure is computed here from the stack; the Reporter agent wrote the words.
 */
export function Report({
  steps,
  levels,
  plan,
  stack,
  picks,
  report,
  budgetLabel,
  cap,
  markdown,
  onBack,
}: {
  steps: { name: string }[];
  levels: Level[];
  plan: PlanResult;
  stack: StackResult;
  picks: Record<number, number>;
  report: ReportResult;
  budgetLabel: string;
  cap: number | null;
  markdown: () => string;
  onBack: () => void;
}) {
  const reduce = useReducedMotion();
  const nex = stackCost(stack, picks);
  const hasty = hastyCost(stack);
  const saved = hasty.total - nex.total;
  const share = hasty.total > 0 ? Math.round((saved / hasty.total) * 100) : 0;
  const fit = budgetFit(nex.total, cap);
  const ai = levels.filter(usesModel).length;
  const checked = plan.steps.filter((s, i) => s.personChecks && usesModel(levels[i])).length;
  const verdict = VERDICTS[report.verdict] ?? VERDICTS.safeguards;
  const [copied, setCopied] = useState(false);
  const top = Math.max(nex.total, hasty.total, 1);

  // Why the verdict reads as it does, from the plan itself rather than a score.
  const reasons = [
    `${ai} of ${levels.length} steps need a model`,
    fit ? (fit.fits ? "Fits your budget" : "Over your budget") : "No budget ceiling given",
    ai === 0 ? "No AI risk to manage" : checked === ai ? "A person checks every AI result" : `A person checks ${checked} of ${ai} AI results`,
  ];

  const bars = [
    { key: "nex", label: "Nex’s plan", total: nex.total, tone: "bg-accent", note: "Each step at the lowest level that works" },
    { key: "hasty", label: "AI everywhere", total: hasty.total, tone: "bg-warning", note: "A model on every step, as a hurried team would" },
  ];

  return (
    <section aria-labelledby="report-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      {/* The verdict. */}
      <section className="card-shadow relative overflow-hidden rounded-2xl border bg-surface/95 p-4 backdrop-blur sm:p-5">
        <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 6 of 6 · Decision report</p>
          <div className="no-print flex flex-wrap gap-2">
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
              <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Icon name="document" size={15} /> Print or PDF
            </Button>
          </div>
        </div>
        <div className="mt-3 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className={clsx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold", verdict.tone)}>
              <Icon name={verdict.icon} size={15} strokeWidth={2.4} /> {verdict.label}
            </p>
            <h2 id="report-title" className="mt-2 text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
              {report.headline}
            </h2>
            <p className="mt-2 text-sm text-foreground/80">{report.subline}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Why this verdict">
              {reasons.map((r) => (
                <li key={r} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium">
                  <Icon name="check" size={11} className="text-accent-2" /> {r}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid content-start gap-2">
            <dl className="grid grid-cols-2 gap-2">
              <Stat label="AI fit" value={`${ai} of ${levels.length}`} sub="steps use a model" />
              <Stat
                label="Est. monthly cost"
                value={usd(nex.total)}
                sub={fit ? (fit.fits ? `Fits your budget (${budgetLabel})` : `Over your ${budgetLabel} budget by ${usd(nex.total - cap!)}`) : `Budget: ${budgetLabel}`}
                tone={fit ? (fit.fits ? "text-success" : "text-danger") : undefined}
              />
              <Stat label="AI everywhere" value={usd(hasty.total)} sub="same steps, a model on each" />
              <Stat
                label={saved >= 0 ? "You save" : "Costs more"}
                value={usd(Math.abs(saved))}
                sub={saved >= 0 ? `a month, ${share}% less` : "a month than AI everywhere"}
                tone={saved >= 0 ? "text-success" : "text-warning"}
              />
            </dl>
            <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-[var(--warning-soft)] p-2.5 text-sm">
              <Icon name="risk" size={16} className="mt-0.5 shrink-0 text-warning" />
              <span>
                <span className="font-semibold">Biggest caution: </span>
                {report.caution}
              </span>
            </p>
          </div>
        </div>
        <NexSays moment={{ emotion: "star", line: report.nexLine }} size={44} className="mt-3" />
      </section>

      <Blueprint steps={steps} levels={levels} plan={plan} stack={stack} picks={picks} costs={nex.items} report={report} />

      {/* The cost reveal. */}
      <Section
        id="cost"
        eyebrow="Running cost, per month"
        title={
          <>
            Same outcome. <span className="marker">Different price tag.</span>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {bars.map((b, i) => (
            <div key={b.key} className={clsx("rounded-xl border p-3", b.key === "nex" && "border-accent/40 bg-accent-soft/30")}>
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold">{b.label}</span>
                <span className="font-mono text-2xl font-semibold tabular-nums">{usd(b.total)}</span>
              </p>
              <div className="mt-2 h-3 rounded-[4px] bg-surface-2" role="img" aria-label={`${b.label}: ${usd(b.total)} a month`}>
                <motion.div
                  className={clsx("h-full rounded-[4px]", b.tone)}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${Math.max((b.total / top) * 100, b.total > 0 ? 1 : 0)}%` }}
                  transition={{ duration: 0.7, delay: 0.15 + i * 0.25, ease: "easeOut" }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted">{b.note}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm font-semibold">
          {saved >= 0 ? (
            <>
              Nex’s plan saves <span className="text-success">{usd(saved)} a month ({share}%)</span>
              {saved > 0 && `, about ${usd(saved * 12)} a year`}.
            </>
          ) : (
            <>Nex’s plan costs {usd(-saved)} a month more here; see the trade-offs below.</>
          )}
        </p>
        <details className="group mt-2 text-sm">
          <summary className="cursor-pointer list-none font-semibold text-accent [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-1">
              Where the difference comes from <Icon name="arrow" size={13} className="rotate-90 transition-transform group-open:-rotate-90" />
            </span>
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Step</th>
                  <th className="py-1.5 pr-3 font-semibold">Nex’s plan</th>
                  <th className="py-1.5 font-semibold">AI everywhere</th>
                </tr>
              </thead>
              <tbody>
                {stack.items.map((it, i) => (
                  <tr key={it.index} className="border-t align-top">
                    <td className="py-1.5 pr-3 font-medium">{steps[it.index]?.name}</td>
                    <td className="py-1.5 pr-3">
                      {chosenOption(it, picks[it.index]).model} <span className="font-mono text-muted">· {usd(nex.items[i])}</span>
                    </td>
                    <td className="py-1.5">
                      {it.hasty.model} <span className="font-mono text-muted">· {usd(hasty.items[i])}</span>
                    </td>
                  </tr>
                ))}
                {nex.fixed > 0 && (
                  <tr className="border-t text-muted">
                    <td className="py-1.5 pr-3">Shared costs (both)</td>
                    <td className="py-1.5 pr-3 font-mono">{usd(nex.fixed)}</td>
                    <td className="py-1.5 font-mono">{usd(hasty.fixed)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </details>
        <p className="mt-2 text-xs text-muted">
          Estimates from list prices at your volume, including any infrastructure (servers, private endpoints, seats); both include the same shared costs. Not a
          quote: check prices before buying.
        </p>
      </Section>

      <FactorMap plan={plan} steps={steps} />

      {/* The trade-offs, honestly. */}
      <Section id="wins" eyebrow="Nex’s plan against AI everywhere" title="Why this architecture wins">
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {report.dimensions.map((d) => {
            const b = BETTER[d.better];
            return (
              <li key={d.name} className="grid content-start gap-1.5 rounded-xl border bg-surface p-3">
                <p className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{d.name}</span>
                  <span className={clsx("inline-flex shrink-0 items-center gap-1 text-[0.7rem] font-semibold", b.tone)}>
                    <Icon name={b.icon} size={11} strokeWidth={2.6} /> {b.label}
                  </span>
                </p>
                <p className="text-xs">
                  <span className="font-semibold text-accent">Nex: </span>
                  {d.nex}
                </p>
                <p className="text-xs text-muted">
                  <span className="font-semibold">AI everywhere: </span>
                  {d.hasty}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm">
          <span className="font-semibold">Bottom line: </span>
          {report.bottomLine}
        </p>
      </Section>

      <div className="grid gap-4 2xl:grid-cols-2">
        <Section id="ship" eyebrow="Before you ship" title={`${report.risks.length} things to get right`}>
          <ol className="grid gap-2">
            {report.risks.map((r, i) => (
              <li key={r.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border bg-surface p-3">
                <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-[var(--warning-soft)] text-sm font-bold text-warning">
                  {i + 1}
                </span>
                <div className="grid gap-1 text-sm">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-foreground/80">{r.risk}</p>
                  <p>
                    <span className="font-semibold text-accent-2">Do: </span>
                    {r.action}
                  </p>
                  {r.consider && <p className="text-xs text-muted">Consider: {r.consider}</p>}
                </div>
              </li>
            ))}
          </ol>
          {(stack.compliance ?? []).length > 0 && (
            <p className="mt-2 text-xs text-muted">
              Also confirm with legal: {stack.compliance.map((c) => c.name).join(" · ")} (see the tech stack).
            </p>
          )}
        </Section>

        <Section id="days" eyebrow="A proposed plan, not a commitment" title="Your first 30 days">
          <ol className="grid gap-2 sm:grid-cols-3 2xl:grid-cols-1">
            {report.plan.map((p, i) => (
              <li key={p.when} className="relative rounded-xl border bg-surface p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">{p.when}</p>
                <p className="mt-0.5 text-sm font-semibold">{p.goal}</p>
                <ul className="mt-1.5 grid gap-1 text-xs text-foreground/80">
                  {p.tasks.map((t) => (
                    <li key={t} className="flex gap-1.5">
                      <Icon name={i === report.plan.length - 1 ? "star" : "check"} size={11} className="mt-0.5 shrink-0 text-muted" />
                      {t}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Section>
      </div>

      {report.assumptions.length > 0 && (
        <p className="text-xs text-muted">
          <span className="font-semibold">Assumptions: </span>
          {report.assumptions.join(" ")}
        </p>
      )}

      <div className="no-print card-shadow flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-surface/95 p-4">
        <p className="text-sm">
          <span className="font-semibold">Ready to start?</span> <span className="text-muted">Share the report, or change a tool and see the numbers move.</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onBack}>
            <Icon name="back" size={15} /> Change the tech stack
          </Button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-full border bg-surface/90 px-5 text-sm font-semibold transition hover:border-accent">
            Check another idea
          </Link>
        </div>
      </div>
      <span role="status" className="sr-only">
        {copied ? "Report copied to the clipboard" : ""}
      </span>
    </section>
  );
}
