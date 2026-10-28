import { MissionList } from "@/components/game/MissionList";
import { NexSays } from "@/components/game/Nex";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { HowItWorks } from "@/components/home/HowItWorks";
import { InView } from "@/components/home/InView";
import { LeverMap } from "@/components/viz/LeverMap";
import { NEX_HOME } from "@/lib/nex";

export default function Home() {
  return (
    <>
      <HeroBackdrop />

      {/* minmax(0, …) columns: the carousel's truncated rows must not widen the page on phones. */}
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-8 lg:min-h-[38rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-12">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">AI Fit Check</p>
          <h1 className="text-balance mt-3 font-display text-4xl font-semibold leading-[1.06] sm:text-6xl">
            Before we spend on AI, decide where it{" "}
            <span className="ladder-underline">pays for itself.</span>
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-foreground/80">
            Break an idea into steps, put each on the AI ladder, then steer the build through data rules, cost, vendors,
            geopolitics and people. Sometimes the best answer is no AI.
          </p>
          <NexSays moment={NEX_HOME} size={84} className="mt-7" />
          <a
            href="#missions"
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-semibold text-accent-contrast shadow-sm transition hover:bg-accent/90 hover:shadow-md"
          >
            Choose a mission
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 5v14M6 13l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
        <HowItWorks />
      </section>

      <section id="missions" aria-labelledby="missions-title" className="mt-12 scroll-mt-6">
        <InView>
          <h2 id="missions-title" className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
            Missions
          </h2>
          <p className="mt-2 max-w-[60ch] text-lg text-muted">
            Three internal ideas. Each takes about five minutes and ends with a decision record you can share.
          </p>
          <div className="mt-6">
            <MissionList />
          </div>
          <div className="mt-6">
            <LeverMap />
          </div>
        </InView>
      </section>

      <p className="mt-16 text-sm text-muted">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
        Nex is borrowed from our Entrepreneurial Investigator app.
      </p>
    </>
  );
}
