"use client";

import { useId, type ReactNode } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Nex } from "@/components/nex/Nex";
import { AnswerCards } from "@/components/flow/AnswerCards";
import { Icon, type IconName } from "@/components/ui/Icon";
import { budgetFit, stackCost, usd } from "@/lib/flow/cost";
import { budgetCapOf, budgetTextOf, isAnswered } from "@/lib/flow/questions";
import { chosenSteps, levelOf, sessionFacts, type Session } from "@/lib/flow/store";
import { LEVEL_IDS, LEVELS, usesModel } from "@/lib/levels";
import type { NexEmotion } from "@/lib/nex";
import { LEVEL_CLASSES } from "@/lib/theme";

/** One part of the summary: a greyed heading until its step is reached, then filled with what was decided. */
function Part({
  icon,
  title,
  status,
  reached,
  onOpen,
  children,
}: {
  icon: IconName;
  title: string;
  status?: string;
  reached: boolean;
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={clsx("border-t pt-3", !reached && "opacity-50")}>
      <h3 id={id} className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        <Icon name={icon} size={14} className={reached ? "text-accent" : undefined} />
        {onOpen ? (
          <button type="button" onClick={onOpen} className="uppercase tracking-wider hover:text-foreground">
            {title}
          </button>
        ) : (
          title
        )}
        {status && <span className="ml-auto font-mono normal-case tracking-normal">{status}</span>}
      </h3>
      {reached && children && <div className="mt-2">{children}</div>}
    </section>
  );
}

/**
 * The running summary beside every step: what the idea is about and how the plan has evolved so far,
 * in the agents' own words (Nex's read of the idea, what the answers add up to, the plan's and the
 * stack's summaries) next to the facts (the sub-steps kept, the levels, the cost). Each part fills in as its step
 * is done, and is a shortcut back to it. On phones it folds away under the title.
 */
export function Mission({
  idea,
  session,
  emotion,
  fixture,
  onStep,
  onQuestion,
}: {
  idea: string;
  session: Session;
  emotion: NexEmotion;
  /** Shows the "test data" tag when the plan came from the fixture. */
  fixture: boolean;
  onStep: (at: Session["at"]) => void;
  onQuestion: (index: number) => void;
}) {
  const kept = chosenSteps(session);
  const facts = sessionFacts(session);
  const answered = session.answers.filter(isAnswered).length;
  const plan = session.plan;
  const levels = plan ? plan.steps.map((_, i) => levelOf(session, i)) : [];
  const picked = Object.keys(session.levelPicks).length;
  const ai = levels.filter(usesModel).length;
  const cost = session.stack ? stackCost(session.stack, session.toolPicks) : null;
  const fit = cost ? budgetFit(cost.total, budgetCapOf(facts)) : null;

  const parts = (
    <div className="grid gap-3">
      <Part icon="form" title="Sub-steps" status={`${kept.length} kept`} reached onOpen={() => onStep("steps")}>
        <ul className="grid gap-0.5 text-xs">
          {kept.map((s, i) => (
            <li key={`${i}-${s.name}`} className="flex min-w-0 items-center gap-1.5">
              <Icon name={s.icon} size={12} className="shrink-0 text-muted" />
              <span className="truncate">{s.name}</span>
            </li>
          ))}
        </ul>
      </Part>

      <Part
        icon="chat"
        title="Your answers"
        status={session.questions ? `${answered} of ${session.questions.length}` : undefined}
        reached={!!session.questions}
        onOpen={session.questions && session.at !== "questions" ? () => onQuestion(0) : undefined}
      >
        {/* The full list while answering; after planning, Nex's one-line read of what they add up to. */}
        {plan?.answersSummary && session.at !== "questions" && <p className="text-xs">{plan.answersSummary}</p>}
        {session.questions && session.at === "questions" && (
          <AnswerCards
            questions={session.questions}
            answers={session.answers}
            current={session.at === "questions" ? Math.min(session.question, session.questions.length - 1) : undefined}
            onPick={onQuestion}
          />
        )}
      </Part>

      <Part icon="idea" title="Where AI fits" status={plan ? `${ai} of ${levels.length} use AI` : undefined} reached={!!plan} onOpen={plan ? () => onStep("plan") : undefined}>
        {plan && (
          <>
            <div className="flex h-2 gap-0.5" aria-hidden="true">
              {LEVEL_IDS.map((id) => {
                const n = levels.filter((l) => l === id).length;
                return n ? <span key={id} className={clsx("h-full rounded-full", LEVEL_CLASSES[id].solid)} style={{ flexGrow: n }} /> : null;
              })}
            </div>
            <p className="mt-1.5 text-xs">{plan.summary}</p>
            {picked > 0 && (
              <p className="mt-1 text-xs font-semibold text-accent">
                {picked} changed by you ({LEVEL_IDS.flatMap((id) => {
                  const n = levels.filter((l) => l === id).length;
                  return n ? [`${n} ${LEVELS[id].name}`] : [];
                }).join(", ")})
              </p>
            )}
          </>
        )}
      </Part>

      <Part icon="chip" title="Tech stack" reached={!!cost} onOpen={cost && session.at !== "stack" ? () => onStep("stack") : undefined}>
        {cost && (
          <>
            <p className="text-xs">
              <span className="font-mono text-sm font-semibold">{usd(cost.total)}</span> a month
              {fit && (
                <span className={clsx("ml-1 font-semibold", fit.fits ? "text-success" : "text-danger")}>
                  · {fit.fits ? "fits" : "over"} the budget ({budgetTextOf(facts)})
                </span>
              )}
            </p>
            <p className="mt-1 text-xs">{session.stack!.summary}</p>
          </>
        )}
      </Part>
      <Part icon="document" title="Report" reached={!!session.report} onOpen={session.report && session.at !== "report" ? () => onStep("report") : undefined}>
        {session.report && <p className="text-xs">{session.report.headline}</p>}
      </Part>
    </div>
  );

  return (
    <aside aria-label="Summary so far" className="no-print card-shadow relative min-w-0 overflow-hidden rounded-2xl border bg-surface/95 p-4 backdrop-blur lg:sticky lg:top-4">
      <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1" />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your mission</p>
          <p className="mt-1 text-balance font-display text-lg font-semibold leading-tight">{session.title}</p>
          {session.about && <p className="mt-1.5 text-sm text-foreground/85">{session.about}</p>}
          <p className="mt-1 text-xs text-muted">
            <span className="sr-only">Your words: </span>“{idea}”
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {fixture && <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 font-semibold text-warning">Test data, not a live plan</span>}
            <Link href="/" className="text-muted underline underline-offset-2 hover:text-foreground">
              Change idea
            </Link>
          </p>
        </div>
        <Nex emotion={emotion} size={56} className="-mr-1" />
      </div>

      <div className="mt-3 hidden lg:block">{parts}</div>
      <details className="mt-3 lg:hidden">
        <summary className="cursor-pointer text-sm font-semibold text-accent">Summary so far</summary>
        <div className="mt-2">{parts}</div>
      </details>
    </aside>
  );
}
