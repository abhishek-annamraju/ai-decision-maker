import { NexSays } from "@/components/game/Nex";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { HomeJourney } from "@/components/home/HomeJourney";
import { NEX_HOME } from "@/lib/nex";

export default function Home() {
  return (
    <>
      <HeroBackdrop />

      <section className="flex min-h-[34rem] items-center py-10 sm:min-h-[36rem]">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">AI Fit Check</p>
          <h1 className="text-balance mt-3 font-display text-4xl font-semibold leading-[1.06] sm:text-6xl">
            Before we spend on AI, decide where it pays for itself.
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-foreground/80">
            Break an idea into steps, put each on the AI ladder, then steer the build through data rules, cost, vendors,
            geopolitics and people. Sometimes the best answer is no AI.
          </p>
          <NexSays moment={NEX_HOME} size={84} className="mt-7" />
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#rung"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 text-base font-semibold text-accent-contrast shadow-sm transition hover:bg-accent/90 hover:shadow-md"
            >
              Start the 2-minute warm-up
            </a>
            <a
              href="#missions"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-foreground/15 bg-surface/70 px-6 text-base font-semibold backdrop-blur transition hover:bg-surface"
            >
              Skip to missions
            </a>
          </div>
        </div>
      </section>

      <HomeJourney />

      <p className="mt-16 text-sm text-muted">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
        Nex is borrowed from our Entrepreneurial Investigator app.
      </p>
    </>
  );
}
