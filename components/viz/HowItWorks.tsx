import { clsx } from "clsx";
import { Icon, leverIcon } from "@/components/ui/Icon";
import { TIERS } from "@/lib/catalog";
import { MISSIONS } from "@/lib/missions";
import { TIER_CLASSES } from "@/lib/theme";

/** Every lever the missions pull, deduplicated, so the map grows as missions are added. */
const LEVERS = [...new Set(MISSIONS.flatMap((m) => m.cards.map((c) => c.lever)))];

const STAGES = [
  {
    n: 1,
    title: "Break it down",
    body: "Split the idea into steps. Put each on the lowest rung that does the job.",
    art: (
      <div className="flex items-end gap-1" aria-hidden="true">
        {TIERS.map((t, i) => (
          <span key={t.id} className={clsx("w-3 rounded-t-sm", TIER_CLASSES[t.id].solid)} style={{ height: 8 + i * 6 }} />
        ))}
      </div>
    ),
  },
  {
    n: 2,
    title: "Pull the levers",
    body: "Data rules, hosting, geopolitics, cost, vendors and people push back. Each card changes the build.",
    art: (
      <div className="relative h-10 w-16" aria-hidden="true">
        {[-8, 0, 8].map((r, i) => (
          <span
            key={r}
            className="absolute inset-x-2 top-0 h-9 rounded-md border bg-surface shadow-sm"
            style={{ rotate: `${r}deg`, zIndex: i }}
          />
        ))}
        <Icon name="globe" size={16} className="absolute left-1/2 top-2.5 z-10 -translate-x-1/2 text-accent" />
      </div>
    ),
  },
  {
    n: 3,
    title: "Debrief",
    body: "Five meters, a monthly cost and a decision record you can paste into Confluence.",
    art: (
      <div className="grid w-16 gap-1" aria-hidden="true">
        {[80, 35, 60, 70, 55].map((w, i) => (
          <span key={i} className="h-1.5 rounded-full bg-surface-2">
            <span className={clsx("block h-full rounded-full", w < 40 ? "bg-warning" : "bg-success")} style={{ width: `${w}%` }} />
          </span>
        ))}
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <div className="grid gap-6">
      <ol className="grid gap-3 md:grid-cols-3">
        {STAGES.map((s) => (
          <li key={s.n} className="relative flex gap-4 rounded-2xl border bg-surface p-4">
            <div className="grid h-14 w-16 shrink-0 place-items-center rounded-xl bg-surface-2">{s.art}</div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">Stage {s.n}</p>
              <p className="font-display text-lg font-semibold">{s.title}</p>
              <p className="mt-0.5 text-sm text-muted">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Progressive disclosure: the full lever map is there for the curious, not in everyone's way. */}
      <details className="group rounded-2xl border bg-surface p-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold">
          <span>
            See all {LEVERS.length} levers that push back{" "}
            <span className="font-normal text-muted">(data, hosting, geopolitics, cost, people…)</span>
          </span>
          <Icon name="arrow" size={16} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
        </summary>
        <ul className="mt-3 flex flex-wrap gap-2">
          {LEVERS.map((l) => (
            <li key={l} className="inline-flex items-center gap-1.5 rounded-full border bg-surface px-3 py-1.5 text-sm">
              <Icon name={leverIcon(l)} size={15} className="text-accent" />
              {l}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
