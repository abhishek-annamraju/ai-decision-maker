"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Actions, Stage } from "@/components/ui/Stage";
import { IdeaForm } from "@/components/idea/IdeaForm";
import { AnswerCards } from "@/components/flow/AnswerCards";
import { Mission } from "@/components/flow/Mission";
import { Questions } from "@/components/flow/Questions";
import { Stepper } from "@/components/flow/Stepper";
import { SubSteps } from "@/components/flow/SubSteps";
import { TechStack } from "@/components/flow/TechStack";
import { WhereAI } from "@/components/flow/WhereAI";
import { Working } from "@/components/flow/Working";
import { FIXTURE_MODEL } from "@/lib/agents/fixture";
import { budgetCapOf, budgetTextOf, firstUnanswered } from "@/lib/flow/questions";
import type { AskResult, NexEvent, PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";
import {
  chosenSteps,
  newSession,
  sessionFacts,
  sessionKey,
  useFlowStore,
  withAnswer,
  withSubSteps,
  type FlowStep,
  type Session,
} from "@/lib/flow/store";
import { planMarkdown } from "@/lib/flow/summary";
import { useHasMounted } from "@/lib/useHasMounted";

type Failure = Extract<NexEvent, { type: "error" }>;

const ORDER: FlowStep[] = ["steps", "questions", "plan", "stack"];
/** Stepper index of a flow step; index 0 is the idea itself. */
const indexOf = (at: FlowStep) => ORDER.indexOf(at) + 1;

/**
 * One idea, five steps: idea → sub-steps → questions → where AI fits → tech stack. The session lives
 * in the tab's storage, so moving back and forth (or refreshing) never pays for the same answer twice;
 * changing sub-steps or answers clears what was planned from them. From the questions on, the answer
 * cards sit beside the step as the plan's inputs.
 */
export function Flow({ idea }: { idea: string }) {
  const mounted = useHasMounted();
  const key = sessionKey(idea);
  const session = useFlowStore((s) => s.sessions[key]);
  const save = useFlowStore((s) => s.set);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [attempt, setAttempt] = useState(0);

  if (!idea) {
    return (
      <div className="mx-auto mt-6 max-w-2xl">
        <Stage>
          <NexSays moment={{ emotion: "listen", line: "What would you like to plan? One sentence is plenty." }} className="mb-5" />
          <IdeaForm size="page" />
        </Stage>
      </div>
    );
  }

  /** Applies a change to the latest stored session (handlers can outlive the render that made them). */
  const update = (fn: (s: Session) => Session) => {
    const current = useFlowStore.getState().sessions[key];
    if (current) save(idea, fn(current));
  };
  const go = (at: FlowStep) => update((s) => ({ ...s, at }));
  const toQuestion = (question: number) => update((s) => ({ ...s, at: "questions", question }));
  const retry = () => {
    setFailure(null);
    setAttempt((a) => a + 1);
  };

  const at = session?.at ?? "steps";
  const furthest = session ? Math.max(indexOf(at), session.plan ? 3 : 0, session.stack ? 4 : 0) : 0;
  const steps = session ? chosenSteps(session) : [];
  const names = steps.map((s) => s.name);
  const stepsIn = steps.map(({ name, detail }) => ({ name, detail }));
  const facts = session ? sessionFacts(session) : [];

  let body: ReactNode;
  if (!mounted) {
    body = <Stage>Loading…</Stage>;
  } else if (failure) {
    body = <Failed idea={idea} failure={failure} onRetry={retry} onBack={session && at !== "steps" ? () => (setFailure(null), go(ORDER[ORDER.indexOf(at) - 1])) : undefined} />;
  } else if (!session) {
    body = (
      <Working key={attempt} request={{ stage: "split", idea }} onDone={(e) => save(idea, newSession(e.result as SplitResult, e.model))} onError={setFailure} />
    );
  } else if (at === "steps") {
    body = <SubSteps subSteps={session.subSteps} onChange={(next) => update((s) => withSubSteps(s, next))} onNext={() => go("questions")} />;
  } else if (!session.questions) {
    body = (
      <Working
        key={`ask-${attempt}`}
        request={{ stage: "ask", idea, title: session.title, steps: stepsIn }}
        onDone={(e) => update((s) => ({ ...s, questions: (e.result as AskResult).questions, answers: [], question: 0 }))}
        onError={setFailure}
      />
    );
  } else if (at === "questions") {
    body = (
      <Questions
        questions={session.questions}
        answers={session.answers}
        index={session.question}
        onAnswer={(i, value) => update((s) => withAnswer(s, i, value))}
        onIndex={(question) => update((s) => ({ ...s, question: Math.max(0, question) }))}
        onDone={() =>
          update((s) => {
            const gap = firstUnanswered(s.questions!, s.answers);
            return gap === -1 ? { ...s, at: "plan" } : { ...s, question: gap };
          })
        }
      />
    );
  } else if (at === "plan" && !session.plan) {
    body = (
      <Working
        key={`plan-${attempt}`}
        request={{ stage: "plan", idea, title: session.title, steps: stepsIn, facts }}
        rows={names}
        onDone={(e) => update((s) => ({ ...s, plan: e.result as PlanResult, model: e.model || s.model }))}
        onError={setFailure}
      />
    );
  } else if (at === "plan") {
    body = (
      <WhereAI
        idea={idea}
        title={session.title}
        steps={stepsIn}
        plan={session.plan!}
        facts={facts}
        onStack={() => go("stack")}
        onChangeAnswers={() => toQuestion(0)}
      />
    );
  } else if (!session.plan) {
    // Answers changed after the stack was found: plan again first.
    body = (
      <Stage>
        <NexSays moment={{ emotion: "think", line: "Your answers changed, so let’s redo where AI fits first." }} className="mb-4" />
        <Button onClick={() => go("plan")}>Find where AI fits</Button>
      </Stage>
    );
  } else if (!session.stack) {
    const plan = session.plan;
    body = (
      <Working
        key={`stack-${attempt}`}
        request={{
          stage: "stack",
          idea,
          title: session.title,
          steps: stepsIn.map((s, i) => ({ ...s, level: plan.steps[i].level, personChecks: plan.steps[i].personChecks })),
          facts,
        }}
        rows={names}
        onDone={(e) => update((s) => ({ ...s, stack: e.result as StackResult, model: e.model || s.model }))}
        onError={setFailure}
      />
    );
  } else {
    body = (
      <TechStack
        idea={idea}
        title={session.title}
        steps={stepsIn}
        plan={session.plan}
        stack={session.stack}
        facts={facts}
        budgetLabel={budgetTextOf(facts) || "not given"}
        cap={budgetCapOf(facts)}
        markdown={() => planMarkdown(idea, session)}
      />
    );
  }

  // Beside every step once the idea is split: the mission card with the journey. While answering, the
  // answer cards sit under it on wide screens and under the question on phones.
  const answering = mounted && !failure && session?.questions && at === "questions";
  const nexLine =
    at === "stack" ? session?.stack?.summary : at === "plan" ? session?.plan?.summary : at === "steps" ? "Pick the sub-steps that apply. Fewer steps, clearer plan." : undefined;
  const answerCards = (className: string) =>
    answering ? (
      <AnswerCards
        questions={session.questions!}
        answers={session.answers}
        current={Math.min(session.question, session.questions!.length - 1)}
        onPick={toQuestion}
        className={className}
      />
    ) : null;

  return (
    <div className="mx-auto mt-2 grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-4">
      <Stepper current={session ? indexOf(at) : 1} furthest={furthest} onGo={(i) => go(ORDER[i - 1])} />
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="text-muted">Your idea:</span>
        <span className="min-w-0 font-semibold">{session?.title || idea}</span>
        {session?.model === FIXTURE_MODEL && (
          <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-xs font-semibold text-warning">Test data, not a live plan</span>
        )}
        <Link href="/" className="ml-auto text-xs text-muted underline-offset-2 hover:text-foreground hover:underline">
          Change idea
        </Link>
      </p>
      {mounted && session ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-6">
          <Mission
            title={session.title}
            idea={idea}
            line={nexLine}
            emotion={at === "stack" ? "star" : at === "questions" ? "listen" : "search"}
            current={indexOf(at)}
            furthest={furthest}
            onGo={(i) => go(ORDER[i - 1])}
          >
            {answerCards("hidden lg:block")}
          </Mission>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
            {body}
            {answerCards("lg:hidden")}
          </div>
        </div>
      ) : (
        body
      )}
    </div>
  );
}

function Failed({ idea, failure, onRetry, onBack }: { idea: string; failure: Failure; onRetry: () => void; onBack?: () => void }) {
  const noKey = failure.code === "not_configured";
  const offTopic = failure.code === "off_topic";
  return (
    <Stage>
      <NexSays moment={{ emotion: offTopic ? "confused" : "sad", line: failure.message }} className="mb-5" />
      {offTopic && <IdeaForm initial={idea} size="page" />}
      <Actions>
        {!noKey && !offTopic && <Button onClick={onRetry}>Try again</Button>}
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            Go back
          </Button>
        )}
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition hover:border-accent">
          Back to the start
        </Link>
      </Actions>
    </Stage>
  );
}
