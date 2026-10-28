import { Icon, leverIcon } from "@/components/ui/Icon";
import { MISSIONS } from "@/lib/missions";

/** Every lever the missions pull, deduplicated, so the map grows as missions are added. */
const LEVERS = [...new Set(MISSIONS.flatMap((m) => m.cards.map((c) => c.lever)))];

/** The full lever map, behind a disclosure: there for the curious, not in everyone's way. */
export function LeverMap() {
  return (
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
  );
}
