import { MissionList } from "@/components/game/MissionList";
import { NexSays } from "@/components/game/Nex";
import { HowItWorks } from "@/components/viz/HowItWorks";
import { LadderHero } from "@/components/viz/LadderHero";
import { METERS } from "@/lib/catalog";
import { NEX_HOME } from "@/lib/nex";
import { Icon } from "@/components/ui/Icon";

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 pt-4 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">AI Fit Check</p>
          <h1 className="text-balance mt-3 font-display text-4xl font-semibold leading-[1.08] sm:text-5xl">
            Before we spend on AI, decide where it pays for itself.
          </h1>
          <p className="mt-4 max-w-[58ch] text-lg text-muted">
            Break an internal idea into steps, place each one on the AI ladder, then steer the build through data rules,
            cost, vendors, geopolitics and people. Sometimes the best answer is no AI.
          </p>
          <NexSays moment={NEX_HOME} size={84} className="mt-6" />
        </div>
        <div className="card-shadow rounded-3xl border bg-surface p-5 sm:p-6">
          <p className="font-display text-lg font-semibold">The ladder: climb only as high as you must</p>
          <p className="mb-4 text-sm text-muted">Each rung up buys capability and costs more to run, govern and trust.</p>
          <LadderHero />
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-display text-2xl font-semibold">How a mission works</h2>
        <HowItWorks />
      </section>

      <section>
        <h2 className="mb-1 font-display text-2xl font-semibold">Five meters, no perfect score</h2>
        <p className="mb-4 text-muted">Every choice moves them. A cheap build nobody trusts doesn’t win.</p>
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          {METERS.map((m) => (
            <li key={m.id} className="rounded-2xl border bg-surface p-4 last:col-span-2 lg:last:col-span-1">
              <span className="mb-2 grid size-9 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icon name={m.id} size={18} />
              </span>
              <strong>{m.name}</strong>
              <p className="text-sm text-muted">{m.help}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 font-display text-2xl font-semibold">Missions</h2>
        <MissionList />
      </section>

      <p className="text-sm text-muted">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
        Nex is borrowed from our Entrepreneurial Investigator app.
      </p>
    </div>
  );
}
