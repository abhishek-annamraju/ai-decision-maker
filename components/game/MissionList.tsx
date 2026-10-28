"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Pill } from "@/components/ui/Card";
import { useResultsStore } from "@/lib/game-store";
import { MISSIONS } from "@/lib/missions";
import { useHasMounted } from "@/lib/useHasMounted";

const RESULT = {
  ready: { label: "Ready to pilot", tone: "success" },
  workable: { label: "Workable", tone: "warning" },
  rework: { label: "Needs rework", tone: "danger" },
} as const;

export function MissionList() {
  const results = useResultsStore((s) => s.results);
  // Results live in localStorage; render them only after hydration to avoid a mismatch.
  const mounted = useHasMounted();
  // Point newcomers at one mission rather than three equal choices.
  const startHere = mounted ? MISSIONS.find((m) => !results[m.id])?.id : MISSIONS[0].id;

  return (
    <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
      {MISSIONS.map((m, i) => {
        const result = mounted ? results[m.id] : undefined;
        return (
          <li key={m.id}>
            <Link
              href={`/mission/${m.id}`}
              className={clsx(
                "card-shadow relative flex h-full flex-col gap-1.5 rounded-2xl border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent",
                startHere === m.id && "ring-2 ring-accent"
              )}
            >
              {startHere === m.id && (
                <span className="absolute -top-3 right-4 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-contrast">
                  {mounted && Object.keys(results).length ? "Up next" : "Start here"}
                </span>
              )}
              <span className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-accent">Mission {i + 1}</span>
                {result && <Pill tone={RESULT[result.level].tone}>{RESULT[result.level].label}</Pill>}
              </span>
              <span className="font-display text-xl font-semibold leading-snug">{m.title}</span>
              <span className="text-muted">{m.tagline}</span>
              {/* The idea's shape before you play: one node per step, rungs still hidden. */}
              <span className="my-3 flex items-center gap-1" aria-label={`${m.steps.length} steps to place`}>
                {m.steps.map((s, j) => (
                  <span key={s.id} className="flex flex-1 items-center gap-1">
                    <span className="h-2 flex-1 rounded-full border border-dashed border-muted/60" />
                    {j < m.steps.length - 1 && <span className="size-1 rounded-full bg-muted/50" />}
                  </span>
                ))}
              </span>
              <span className="mt-auto grid grid-cols-3 gap-2 border-t pt-3 text-xs text-muted">
                <span>
                  <span className="block font-mono text-sm font-semibold text-foreground">{m.steps.length}</span>steps
                </span>
                <span>
                  <span className="block font-mono text-sm font-semibold text-foreground">{m.cards.length}</span>branching cards
                </span>
                <span>
                  <span className="block font-mono text-sm font-semibold text-foreground">
                    ${m.budgetMonthly.toLocaleString("en-US")}
                  </span>
                  budget/mo
                </span>
              </span>
              <span className="text-xs text-muted">{m.team}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
