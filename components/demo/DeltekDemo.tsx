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
import { DEMO_ANSWERS, DEMO_FACTS, DEMO_FIRM, DEMO_IDEA, DEMO_KEPT, DEMO_PLAN, DEMO_QUESTIONS, DEMO_REPORT, DEMO_STACK, DEMO_STEPS, DEMO_TITLE } from "@/lib/demo/deltek";
import { ACT, CHAR_MS } from "@/lib/demo/player";
import { DEMO_BEATS, DEMO_KEY_STEP, DEMO_STEPS_PLAYED, DEMO_TAGLINE, type DemoScene, type SceneId } from "@/lib/demo/script";
import { budgetCapOf, budgetTextOf, type Answers } from "@/lib/flow/questions";
import type { Level } from "@/lib/levels";

const steps = DEMO_KEPT.map((s) => ({ name: s.name, detail: s.detail }));
const levels: Level[] = DEMO_PLAN.steps.map((s) => s.level);
const budget = budgetTextOf(DEMO_FACTS);
const cap = budgetCapOf(DEMO_FACTS);
const noop = () => {};
const markdown = () => `# ${DEMO_TITLE}\n\n${DEMO_IDEA}`;

/** Where each question moment starts: which question is on screen, with the ones before it answered. */
const QUESTION_AT: Partial<Record<SceneId, number>> = { "q-pick": 0, "q-audit": 3, "q-skip": 5, "q-done": 6 };

/** Step 1: the idea, typed in as the moment plays. */
function IdeaScreen({ typing }: { typing: boolean }) {
  const now = useNow();
  const chars = typing ? Math.max(0, Math.floor((now - ACT) / CHAR_MS)) : DEMO_IDEA.length;
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5 py-6">
      <h2 className="text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">
        Before we spend on AI, decide where it <span className="ladder-underline">pays for itself.</span>
      </h2>
      <IdeaForm value={DEMO_IDEA.slice(0, chars)} onSubmit={noop} />
      <NexSays moment={{ emotion: "listen", line: `${DEMO_FIRM} runs about 120 projects, many of them audited government work.` }} size={48} />
    </div>
  );
}

function SubStepsScreen({ ticked }: { ticked: boolean }) {
  const [subSteps, setSubSteps] = useState(ticked ? DEMO_KEPT : DEMO_STEPS);
  return <SubSteps subSteps={subSteps} onChange={setSubSteps} onNext={noop} />;
}

function QuestionsScreen({ at }: { at: number }) {
  const [answers, setAnswers] = useState<Answers>(DEMO_ANSWERS.map((a, i) => (i < at ? a : null)));
  const [index, setIndex] = useState(at);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Questions
        questions={DEMO_QUESTIONS}
        answers={answers}
        index={index}
        onAnswer={(i, value) => setAnswers((a) => a.map((x, k) => (k === i ? value : x)))}
        onIndex={setIndex}
        onDone={noop}
      />
    </div>
  );
}

function PlanScreen() {
  const [picks, setPicks] = useState<Record<number, Level>>({});
  return (
    <WhereAI
      idea={DEMO_IDEA}
      title={DEMO_TITLE}
      steps={steps}
      plan={DEMO_PLAN}
      levels={levels.map((l, i) => picks[i] ?? l)}
      changes={{}}
      facts={DEMO_FACTS}
      onLevel={(i, level) => setPicks((p) => ({ ...p, [i]: level }))}
      onStack={noop}
      onChangeAnswers={noop}
    />
  );
}

function StackScreen() {
  const [picks, setPicks] = useState<Record<number, number>>({});
  return (
    <TechStack
      idea={DEMO_IDEA}
      title={DEMO_TITLE}
      steps={steps}
      plan={DEMO_PLAN}
      levels={levels}
      stack={DEMO_STACK}
      picks={picks}
      changes={{}}
      facts={DEMO_FACTS}
      budgetLabel={budget}
      cap={cap}
      onPick={(i, option) => setPicks((p) => ({ ...p, [i]: option }))}
      onNewTool={noop}
      markdown={markdown}
      onReport={noop}
    />
  );
}

function ReportScreen() {
  return (
    <Report
      steps={steps}
      levels={levels}
      plan={DEMO_PLAN}
      stack={DEMO_STACK}
      picks={{}}
      report={DEMO_REPORT}
      budgetLabel={budget}
      cap={cap}
      markdown={markdown}
      onBack={noop}
    />
  );
}

function Screen({ scene, step }: { scene: DemoScene; step: number }) {
  switch (step) {
    case 1:
      return <IdeaScreen typing={scene.id === "idea-type"} />;
    case 2:
      return <SubStepsScreen ticked={scene.id === "steps-next"} />;
    case 3:
      return <QuestionsScreen at={QUESTION_AT[scene.id] ?? 0} />;
    case 4:
      return <PlanScreen />;
    case 5:
      return <StackScreen />;
    default:
      return <ReportScreen />;
  }
}

/**
 * /deltek-demo: AI Fit Check on one project-management idea, played like a video over the real
 * screens. Every moment starts from the script's state, so seeking always lands in the same place;
 * pause anywhere and the screen is yours to click.
 */
export function DeltekDemo() {
  return (
    <Player
      title={
        <>
          AI in project management <span className="font-sans text-sm font-normal text-muted">· a guided demo</span>
        </>
      }
      tagline={DEMO_TAGLINE}
      steps={DEMO_STEPS_PLAYED}
      beats={DEMO_BEATS}
      keyStep={DEMO_KEY_STEP}
      skipLabel="Skip to Step 4: where AI fits"
      cover={{
        icon: "chart",
        title: DEMO_FIRM,
        text: "A fictional engineering firm with about 120 active projects, much of it audited government work. Its project-controls lead wants AI to flag projects at risk and draft weekly status reports.",
      }}
      endNote="Harbor & Pine Engineering is fictional and every figure is an example. Costs are computed by the app from example list prices; nothing here calls a model."
      endActions={
        <Link href="/" className="inline-flex min-h-10 items-center rounded-full bg-white px-5 text-sm font-bold text-accent shadow-sm hover:bg-accent-soft">
          Try it on your own idea
        </Link>
      }
      renderScreen={(scene, step) => <Screen scene={scene} step={step} />}
    />
  );
}
