"use client";

import Link from "next/link";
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

  return (
    <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
      {MISSIONS.map((m, i) => {
        const result = mounted ? results[m.id] : undefined;
        return (
          <li key={m.id}>
            <Link
              href={`/mission/${m.id}`}
              className="card-shadow flex h-full flex-col gap-1.5 rounded-2xl border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-accent">Mission {i + 1}</span>
              <span className="text-lg font-bold">{m.title}</span>
              <span className="text-muted">{m.tagline}</span>
              <span className="mt-auto flex flex-wrap items-center gap-2 pt-2 text-sm text-muted">
                {m.team}
                {result && <Pill tone={RESULT[result.level].tone}>{RESULT[result.level].label}</Pill>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
