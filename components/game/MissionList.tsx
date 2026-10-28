"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Pill } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { useResultsStore } from "@/lib/game-store";
import { MISSIONS } from "@/lib/missions";
import { useHasMounted } from "@/lib/useHasMounted";

const RESULT = {
  ready: { label: "Ready to pilot", tone: "success" },
  workable: { label: "Workable", tone: "warning" },
  rework: { label: "Needs rework", tone: "danger" },
} as const;

// One colour per mission, from the same palette as the ladder.
const ACCENTS = ["bg-tier-automation", "bg-tier-agent", "bg-tier-none"];

/** The mission picker: compact tiles that fit in the hero, so choosing needs no scrolling. */
export function MissionList() {
  const results = useResultsStore((s) => s.results);
  // Results live in localStorage; render them only after hydration to avoid a mismatch.
  const mounted = useHasMounted();
  // Point newcomers at one mission rather than three equal choices.
  const startHere = mounted ? MISSIONS.find((m) => !results[m.id])?.id : MISSIONS[0].id;

  return (
    <ul className="grid gap-2.5 sm:grid-cols-3">
      {MISSIONS.map((m, i) => {
        const result = mounted ? results[m.id] : undefined;
        return (
          <li key={m.id}>
            <Link
              href={`/mission/${m.id}`}
              className={clsx(
                "card-shadow group relative flex h-full flex-col gap-2 overflow-hidden rounded-2xl border bg-surface/90 p-3.5 pt-4 backdrop-blur transition hover:-translate-y-0.5 hover:border-accent",
                startHere === m.id && "ring-2 ring-accent"
              )}
            >
              <span aria-hidden="true" className={clsx("absolute inset-x-0 top-0 h-1", ACCENTS[i % ACCENTS.length])} />
              <span className="flex items-start justify-between gap-2">
                <span className="font-display text-base font-semibold leading-snug">{m.short ?? m.title}</span>
                {startHere === m.id && !result && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-accent-contrast">
                    {mounted && Object.keys(results).length ? "Up next" : "Start here"}
                  </span>
                )}
              </span>
              <span className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs text-muted">
                {result ? <Pill tone={RESULT[result.level].tone}>{RESULT[result.level].label}</Pill> : <span className="truncate">{m.team}</span>}
                <Icon name="arrow" size={15} className="shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
