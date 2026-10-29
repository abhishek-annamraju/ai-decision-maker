"use client";

import { useId } from "react";
import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { answerText, isAnswered, type Answers, type Question } from "@/lib/flow/questions";

/**
 * Question progress, then one card per question. Cards start greyed and lock in with their value once
 * answered, so the user sees the facts of the idea settle as they go. Each card is a shortcut back to
 * its question.
 */
export function AnswerCards({
  questions,
  answers,
  current,
  onPick,
  className,
}: {
  questions: Question[];
  answers: Answers;
  /** The question on screen, highlighted. */
  current: number;
  onPick: (index: number) => void;
  className?: string;
}) {
  const done = questions.filter((_, i) => isAnswered(answers[i])).length;
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={clsx("card-shadow min-w-0 rounded-2xl border bg-surface/95 p-4 backdrop-blur", className)}>
      <h2 id={titleId} className="flex items-baseline justify-between text-sm font-semibold">
        Your answers
        <span className="font-mono text-xs text-muted">
          {done} of {questions.length}
        </span>
      </h2>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${done} of ${questions.length} answered`}>
        <div className="h-full rounded-full bg-accent motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${(done / questions.length) * 100}%` }} />
      </div>
      <ol className="mt-3 grid grid-cols-2 gap-1.5 lg:grid-cols-1">
        {questions.map((q, i) => {
          const answered = isAnswered(answers[i]);
          const text = answerText(q, answers[i]);
          return (
            <li key={i} className="min-w-0">
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={current === i ? "step" : undefined}
                aria-label={`${q.topic}: ${answered ? text : "not answered yet"}`}
                className={clsx(
                  "relative flex w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 py-2 text-left transition-[background-color,border-color,opacity] duration-300",
                  answered ? "border-accent/30 bg-surface motion-safe:animate-[lock-in_0.45s_ease-out]" : "border-dashed bg-transparent opacity-55 hover:opacity-80",
                  current === i && "ring-2 ring-accent"
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx("grid size-7 shrink-0 place-items-center rounded-lg", answered ? "bg-accent text-accent-contrast" : "bg-surface-2 text-muted")}
                >
                  <Icon name={answered ? "check" : q.icon} size={answered ? 13 : 15} strokeWidth={answered ? 3 : 1.8} />
                </span>
                <span className="grid min-w-0">
                  <span className="truncate text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{q.topic}</span>
                  <span key={text} className={clsx("truncate text-sm", answered ? "font-semibold motion-safe:animate-[rise-in_0.3s_ease-out]" : "text-muted")}>
                    {answered ? text : "Not answered yet"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
