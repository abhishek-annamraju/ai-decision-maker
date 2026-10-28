import { MissionList } from "@/components/game/MissionList";
import { METERS, TIERS } from "@/lib/catalog";
import { TIER_CLASSES } from "@/lib/theme";
import { clsx } from "clsx";

export default function Home() {
  return (
    <div className="space-y-8">
      <section className="pt-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">AI Fit Check</p>
        <h1 className="text-balance mt-2 max-w-[20ch] text-4xl font-bold leading-tight sm:text-5xl">
          Before we spend on AI, decide where it pays for itself.
        </h1>
        <p className="mt-3 max-w-[62ch] text-lg text-muted">
          Pick an internal idea. Break it into steps, place each one on the AI ladder, then steer the build through
          data rules, cost, vendors, geopolitics and people. Sometimes the best answer is no AI.
        </p>
      </section>

      <section className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-3 font-bold">The ladder: climb only as high as you must</h2>
          <ol className="flex flex-col-reverse gap-1.5">
            {TIERS.map((t, i) => (
              <li
                key={t.id}
                className={clsx(
                  "flex items-baseline gap-3 rounded-xl border border-l-4 bg-surface px-3 py-2.5",
                  TIER_CLASSES[t.id].border
                )}
              >
                <span className={clsx("font-bold", TIER_CLASSES[t.id].text)}>{i + 1}</span>
                <span>
                  <strong>{t.name}</strong> <span className="text-muted">{t.example}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="mb-3 font-bold">Five meters, no perfect score</h2>
          <ul className="grid gap-1.5">
            {METERS.map((m) => (
              <li key={m.id} className="rounded-xl border bg-surface px-3 py-2.5">
                <strong>{m.name}</strong> <span className="text-muted">{m.help}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-bold">Missions</h2>
        <MissionList />
      </section>

      <p className="text-sm text-muted">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
      </p>
    </div>
  );
}
