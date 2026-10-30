"use client";

import { useState } from "react";
import Link from "next/link";
import { NexSays } from "@/components/nex/Nex";
import { IdeaForm } from "@/components/idea/IdeaForm";
import { Questions } from "@/components/flow/Questions";
import { Report } from "@/components/flow/Report";
import { SubSteps } from "@/components/flow/SubSteps";
import { TechStack } from "@/components/flow/TechStack";
import { WhereAI } from "@/components/flow/WhereAI";
import { Player } from "@/components/demo/Player";
import { useNow } from "@/components/demo/clock";
import type { DemoExample } from "@/lib/demo/example";
import { ACT, CHAR_MS, type Scene } from "@/lib/demo/player";
import { budgetCapOf, budgetTextOf, type Answers } from "@/lib/flow/questions";
import type { Level } from "@/lib/levels";

const noop = () => {};

/** Step 1: the idea, typed in as the moment plays. */
function IdeaScreen({ ex, typing }: { ex: DemoExample; typing: boolean }) {
  const now = useNow();
  const chars = typing ? Math.max(0, Math.floor((now - ACT) / CHAR_MS)) : ex.idea.length;
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5 py-6">
      <h2 className="text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
        Before we spend on AI, decide where it <span className="ladder-underline">pays for itself.</span>
      </h2>
      <IdeaForm value={ex.idea.slice(0, chars)} onSubmit={noop} />
      <NexSays moment={{ emotion: "listen", line: ex.nexLine }} size={48} />
    </div>
  );
}

function SubStepsScreen({ ex, ticked }: { ex: DemoExample; ticked: boolean }) {
  const [subSteps, setSubSteps] = useState(ticked ? ex.kept : ex.steps);
  return <SubSteps subSteps={subSteps} onChange={setSubSteps} onNext={noop} />;
}

function QuestionsScreen({ ex, at }: { ex: DemoExample; at: number }) {
  const [answers, setAnswers] = useState<Answers>(ex.answers.map((a, i) => (i < at ? a : null)));
  const [index, setIndex] = useState(at);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Questions
        questions={ex.questions}
        answers={answers}
        index={index}
        onAnswer={(i, value) => setAnswers((a) => a.map((x, k) => (k === i ? value : x)))}
        onIndex={setIndex}
        onDone={noop}
      />
    </div>
  );
}

const stepsOf = (ex: DemoExample) => ex.kept.map((s) => ({ name: s.name, detail: s.detail }));
const levelsOf = (ex: DemoExample): Level[] => ex.plan.steps.map((s) => s.level);
const markdownOf = (ex: DemoExample) => () => `# ${ex.planTitle}\n\n${ex.idea}`;

function PlanScreen({ ex }: { ex: DemoExample }) {
  const [picks, setPicks] = useState<Record<number, Level>>({});
  return (
    <WhereAI
      idea={ex.idea}
      title={ex.planTitle}
      steps={stepsOf(ex)}
      plan={ex.plan}
      levels={levelsOf(ex).map((l, i) => picks[i] ?? l)}
      changes={{}}
      facts={ex.facts}
      onLevel={(i, level) => setPicks((p) => ({ ...p, [i]: level }))}
      onStack={noop}
      onChangeAnswers={noop}
    />
  );
}

function StackScreen({ ex }: { ex: DemoExample }) {
  const [picks, setPicks] = useState<Record<number, number>>({});
  return (
    <TechStack
      idea={ex.idea}
      title={ex.planTitle}
      steps={stepsOf(ex)}
      plan={ex.plan}
      levels={levelsOf(ex)}
      stack={ex.stack}
      picks={picks}
      changes={{}}
      facts={ex.facts}
      budgetLabel={budgetTextOf(ex.facts)}
      cap={budgetCapOf(ex.facts)}
      onPick={(i, option) => setPicks((p) => ({ ...p, [i]: option }))}
      onNewTool={noop}
      markdown={markdownOf(ex)}
      onReport={noop}
    />
  );
}

function ReportScreen({ ex }: { ex: DemoExample }) {
  return (
    <Report
      steps={stepsOf(ex)}
      levels={levelsOf(ex)}
      plan={ex.plan}
      stack={ex.stack}
      picks={{}}
      report={ex.report}
      budgetLabel={budgetTextOf(ex.facts)}
      cap={budgetCapOf(ex.facts)}
      markdown={markdownOf(ex)}
      onBack={noop}
    />
  );
}

function Screen({ ex, scene, step }: { ex: DemoExample; scene: Scene; step: number }) {
  switch (step) {
    case 1:
      return <IdeaScreen ex={ex} typing={scene.id === "idea-type"} />;
    case 2:
      return <SubStepsScreen ex={ex} ticked={scene.id === "steps-next"} />;
    case 3:
      return <QuestionsScreen ex={ex} at={ex.questionAt[scene.id] ?? 0} />;
    case 4:
      return <PlanScreen ex={ex} />;
    case 5:
      return <StackScreen ex={ex} />;
    default:
      return <ReportScreen ex={ex} />;
  }
}

/**
 * A guided demo: AI Fit Check on one idea, played like a video over the real screens. Every moment
 * starts from the script's state, so seeking always lands in the same place; pause anywhere and the
 * screen is yours to click.
 */
export function GuidedDemo({ ex }: { ex: DemoExample }) {
  return (
    <Player
      title={
        <>
          {ex.title.main} <span className="font-sans text-sm font-normal text-muted">· {ex.title.sub}</span>
        </>
      }
      tagline={ex.tagline}
      steps={ex.stepsPlayed}
      beats={ex.beats}
      keyStep={ex.keyStep}
      cover={ex.cover}
      endNote={ex.endNote}
      endActions={
        <Link href="/" className="inline-flex min-h-10 items-center rounded-full bg-white px-5 text-sm font-bold text-accent shadow-sm hover:bg-accent-soft">
          Try it on your own idea
        </Link>
      }
      renderScreen={(scene, step) => <Screen ex={ex} scene={scene} step={step} />}
    />
  );
}
