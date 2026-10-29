"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { budgetFit, chosenOption, hastyCost, stackCost, usd } from "@/lib/flow/cost";
import type { ReportResult, StackResult } from "@/lib/flow/schema";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

const BETTER = {
  nex: { label: "Nex’s plan", tone: "bg-[var(--success-soft)] text-success" },
  hasty: { label: "AI everywhere", tone: "bg-[var(--warning-soft)] text-warning" },
  same: { label: "About the same", tone: "bg-surface-2 text-muted" },
};

/**
 * Step 6: the report. Nex's plan against the hasty "AI everywhere" approach for the same steps. Every
 * figure is computed here from the stack (each step's chosen option against its "AI everywhere" option,
 * same fixed costs for both); the Reporter agent wrote the words around them.
 */
export function Report({
  steps,
  levels,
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
  stack: StackResult;
  picks: Record<number, number>;
  report: ReportResult;
  budgetLabel: string;
  cap: number | null;
  markdown: () => string;
  onBack: () => void;
}) {
  const nex = stackCost(stack, picks);
  const hasty = hastyCost(stack);
  const saved = hasty.total - nex.total;
  const share = hasty.total > 0 ? Math.round((saved / hasty.total) * 100) : 0;
  const scale = Math.max(nex.total, hasty.total, cap ?? 0, 1);
  const [copied, setCopied] = useState(false);

  const bars = [
    { label: "Nex’s plan", total: nex.total, tone: "bg-accent" },
    { label: "AI everywhere", total: hasty.total, tone: "bg-warning" },
  ];

  return (
    <section aria-labelledby="report-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Step 6 of 6 · Report</p>
          <h2 id="report-title" className="mt-1 text-balance font-display text-lg font-semibold leading-tight sm:text-xl">
            {report.headline}
          </h2>
        </div>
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
            <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? "Copied" : "Copy report"}
          </Button>
          <Button onClick={() => window.print()}>
            <Icon name="document" size={15} /> Print or save as PDF
          </Button>
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section aria-labelledby="summary-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <h3 id="summary-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
            Summary for management
          </h3>
          <p className="mt-2 text-sm leading-relaxed">{report.summary}</p>
        </section>

        {/* The money: both monthly totals as bars on one scale, with the budget line. */}
        <section aria-labelledby="money-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <h3 id="money-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
            Running cost, per month
          </h3>
          <div className="mt-3 grid gap-2.5">
            {bars.map((b) => (
              <div key={b.label} className="grid grid-cols-[7rem_minmax(0,1fr)_5.5rem] items-center gap-2 text-sm">
                <span className="font-semibold">{b.label}</span>
                <span className="relative h-3 rounded-[4px] bg-surface-2">
                  <span className={clsx("absolute inset-y-0 left-0 rounded-[4px]", b.tone)} style={{ width: `${(b.total / scale) * 100}%` }} />
                  {cap !== null && <span aria-hidden="true" className="absolute -bottom-1 -top-1 w-0.5 bg-foreground" style={{ left: `${(cap / scale) * 100}%` }} />}
                </span>
                <span className="text-right font-mono font-semibold tabular-nums">{usd(b.total)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm">
            {saved > 0 ? (
              <>
                Nex’s plan saves <strong className="font-mono">{usd(saved)}</strong> a month ({share}%), about{" "}
                <strong className="font-mono">{usd(saved * 12)}</strong> a year.
              </>
            ) : (
              <>AI everywhere would not cost more here; the difference is in risk and upkeep.</>
            )}
            {cap !== null && (
              <span className="text-muted">
                {" "}
                Budget {budgetLabel}: Nex’s plan {budgetFit(nex.total, cap)?.fits ? "fits" : "is over"}, AI everywhere{" "}
                {budgetFit(hasty.total, cap)?.fits ? "fits" : "is over"}.
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">Both include the same fixed costs ({usd(nex.fixed)} a month). Estimates from list prices.</p>
        </section>
      </div>

      <section aria-labelledby="steps-title" className="card-shadow overflow-x-auto rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <h3 id="steps-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
          Step by step
        </h3>
        <table className="mt-2 w-full min-w-[40rem] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr className="border-b">
              <th scope="col" className="py-2 pr-3 font-semibold">Sub-step</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Nex’s plan</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Per month</th>
              <th scope="col" className="py-2 pr-3 font-semibold">AI everywhere</th>
              <th scope="col" className="py-2 text-right font-semibold">Per month</th>
            </tr>
          </thead>
          <tbody>
            {stack.items.map((it, i) => (
              <tr key={it.index} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium">{steps[it.index]?.name}</th>
                <td className="py-2 pr-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={clsx("size-2 shrink-0 rounded-full", LEVEL_CLASSES[levels[it.index]].solid)} aria-hidden="true" />
                    <span>
                      {chosenOption(it, picks[it.index]).model} <span className="text-muted">· {LEVELS[levels[it.index]].name}</span>
                    </span>
                  </span>
                </td>
                <td className="py-2 pr-3 text-right font-mono tabular-nums">{usd(nex.items[i])}</td>
                <td className="py-2 pr-3">{it.hasty.model}</td>
                <td className="py-2 text-right font-mono tabular-nums">{usd(hasty.items[i])}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="pt-2 pr-3">Total, with fixed costs</th>
              <td />
              <td className="pt-2 pr-3 text-right font-mono tabular-nums">{usd(nex.total)}</td>
              <td />
              <td className="pt-2 text-right font-mono tabular-nums">{usd(hasty.total)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section aria-labelledby="compare-title" className="card-shadow overflow-x-auto rounded-2xl border bg-surface/95 p-4 backdrop-blur">
        <h3 id="compare-title" className="text-xs font-semibold uppercase tracking-wider text-muted">
          Beyond cost: management, tech and risk
        </h3>
        <table className="mt-2 w-full min-w-[40rem] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr className="border-b">
              <th scope="col" className="py-2 pr-3 font-semibold">Area</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Nex’s plan</th>
              <th scope="col" className="py-2 pr-3 font-semibold">AI everywhere</th>
              <th scope="col" className="py-2 font-semibold">Better</th>
            </tr>
          </thead>
          <tbody>
            {report.dimensions.map((d) => (
              <tr key={d.name} className="border-b align-top last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium">{d.name}</th>
                <td className="py-2 pr-3">{d.nex}</td>
                <td className="py-2 pr-3">{d.hasty}</td>
                <td className="py-2">
                  <span className={clsx("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold", BETTER[d.better].tone)}>{BETTER[d.better].label}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="risks-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <h3 id="risks-title" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            <Icon name="risk" size={14} className="text-warning" /> Risks of AI everywhere
          </h3>
          <ul className="mt-2 grid gap-1.5 pl-4 text-sm">
            {report.hastyRisks.map((r) => (
              <li key={r} className="list-disc">
                {r}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="next-title" className="card-shadow rounded-2xl border bg-surface/95 p-4 backdrop-blur">
          <h3 id="next-title" className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            <Icon name="check" size={14} className="text-success" /> Next steps
          </h3>
          <ol className="mt-2 grid gap-1.5 pl-4 text-sm">
            {report.nextSteps.map((n) => (
              <li key={n} className="list-decimal">
                {n}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="no-print flex flex-wrap items-center gap-2.5">
        <Button variant="secondary" onClick={onBack}>
          <Icon name="back" size={15} /> Back to the tech stack
        </Button>
        <span className="text-xs text-muted">Figures are computed by the app from list-price estimates; Nex’s Reporter agent wrote the words.</span>
      </div>
    </section>
  );
}
