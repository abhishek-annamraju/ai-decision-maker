import { MissionList } from "@/components/game/MissionList";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { HowItWorks } from "@/components/home/HowItWorks";
import { IdeaForm } from "@/components/idea/IdeaForm";
import { LeverMap } from "@/components/viz/LeverMap";

export default function Home() {
  return (
    <>
      <HeroBackdrop />

      {/* Headline, mission picker and the how-it-works video all fit in the first screen. */}
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 pb-8 pt-2 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-12">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">AI Fit Check</p>
          <h1 className="text-balance mt-2 font-display text-3xl font-semibold leading-[1.1] sm:text-4xl xl:text-[2.6rem]">
            Before we spend on AI, decide where it <span className="ladder-underline">pays for itself.</span>
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-foreground/80">
            Split an idea into sub-features, give each the right level of AI, and see the cost and risk. Sometimes
            the best answer is no AI.
          </p>

          <div className="mt-6">
            <IdeaForm />
          </div>

          <h2 id="missions" className="mb-2.5 mt-6 scroll-mt-6 text-sm font-semibold">
            Or play a ready-made mission
          </h2>
          <MissionList />
        </div>
        <HowItWorks />
      </section>

      <div className="mt-4">
        <LeverMap />
      </div>

      <p className="mt-10 text-sm text-muted">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
        Nex is borrowed from our Entrepreneurial Investigator app.
      </p>
    </>
  );
}
