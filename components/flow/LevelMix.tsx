import { clsx } from "clsx";
import { LEVEL_IDS, LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/**
 * Part-to-whole: how many steps landed on each level, lowest first. A stacked bar with 2px gaps, then a
 * legend entry per level with its count, name and what it does, so it reads without colour.
 */
export function LevelMix({ levels, className }: { levels: Level[]; className?: string }) {
  const counts = LEVEL_IDS.map((id) => ({ id, n: levels.filter((l) => l === id).length })).filter((c) => c.n > 0);
  return (
    <figure className={clsx("card-shadow m-0 rounded-2xl border bg-surface/95 p-4 backdrop-blur", className)}>
      <div className="flex h-3 gap-0.5" role="img" aria-label={counts.map((c) => `${LEVELS[c.id].name}: ${c.n}`).join(", ")}>
        {counts.map((c) => (
          <div key={c.id} className={clsx("h-full rounded-[4px]", LEVEL_CLASSES[c.id].solid)} style={{ flexGrow: c.n, flexBasis: 0 }} />
        ))}
      </div>
      <ul aria-hidden="true" className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {counts.map((c) => (
          <li key={c.id} className="flex items-center gap-2">
            <span className={clsx("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white", LEVEL_CLASSES[c.id].solid)}>{c.n}</span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">{LEVELS[c.id].name}</span>
              <span className="block text-xs text-muted">{LEVELS[c.id].does}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
