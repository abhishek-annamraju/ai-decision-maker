import { HeroBackdrop } from "@/components/home/HeroBackdrop";
import { HowItWorks } from "@/components/home/HowItWorks";
import { IdeaForm } from "@/components/idea/IdeaForm";

export default function Home() {
  return (
    // The home page keeps a narrower column than the planning pages, which use the full width.
    <div className="mx-auto max-w-7xl">
      <HeroBackdrop />

      {/* Headline, the idea box and the how-it-works video all fit in the first screen. */}
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 pb-8 pt-2 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-12">
        <div>
          <h1 className="text-balance font-display text-3xl font-semibold leading-[1.1] sm:text-4xl xl:text-[2.6rem]">
            Before we spend on AI, decide where it <span className="ladder-underline">pays for itself.</span>
          </h1>
          <p className="mt-3 max-w-[54ch] text-base text-foreground/80">
            Nex splits your idea into steps, asks a few questions, then shows where AI fits, which models to use and
            what it costs. Sometimes the best answer is no AI.
          </p>

          <div className="mt-6">
            <IdeaForm />
          </div>
        </div>
        <HowItWorks />
      </section>

      <p className="mt-10 text-sm text-muted">
        Costs are estimates from list prices, for comparing options, not vendor quotes. Nex is borrowed from our
        Entrepreneurial Investigator app.
      </p>
    </div>
  );
}
