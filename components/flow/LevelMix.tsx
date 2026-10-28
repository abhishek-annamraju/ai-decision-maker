import { clsx } from "clsx";
import { LEVEL_IDS, LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/**
 * Part-to-whole: how many steps landed on each level, lowest first. A stacked bar with 2px gaps and
 * a direct label under each segment, so it reads without a legend or colour.
 */
export function LevelMix({ levels }: { levels: Level[] }) {
  const counts = LEVEL_IDS.map((id) => ({ id, n: levels.filter((l) => l === id).length })).filter((c) => c.n > 0);
  return (
    <figure className="m-0">
      <div className="flex h-3 gap-0.5" role="img" aria-label={counts.map((c) => `${LEVELS[c.id].name}: ${c.n}`).join(", ")}>
        {counts.map((c) => (
          <div key={c.id} className={clsx("h-full rounded-[4px]", LEVEL_CLASSES[c.id].solid)} style={{ flexGrow: c.n, flexBasis: 0 }} />
        ))}
      </div>
      <div className="mt-1 flex gap-0.5 text-xs" aria-hidden="true">
        {counts.map((c) => (
          <span key={c.id} className="min-w-0 truncate text-muted" style={{ flexGrow: c.n, flexBasis: 0 }}>
            <span className="font-semibold text-foreground">{c.n}</span> {LEVELS[c.id].name}
          </span>
        ))}
      </div>
    </figure>
  );
}
