"use client";

import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { answerText, isAnswered, type Answers, type Question } from "@/lib/flow/questions";

/**
 * One card per question. Cards start greyed and lock in with their value once answered, so the user
 * sees the facts of the idea settle as they go; on later steps they stay as the plan's inputs. Each
 * card is a shortcut back to its question.
 */
export function AnswerCards({
  questions,
  answers,
  current,
  onPick,
}: {
  questions: Question[];
  answers: Answers;
  /** The question on screen, highlighted while answering. */
  current?: number;
  onPick: (index: number) => void;
}) {
  const done = questions.filter((_, i) => isAnswered(answers[i])).length;
  return (
    <aside aria-labelledby="answers-title" className="min-w-0 lg:sticky lg:top-4">
      <h2 id="answers-title" className="mb-2 flex items-baseline justify-between text-xs font-semibold uppercase tracking-wider text-muted">
        Your answers
        <span className="font-mono normal-case tracking-normal">
          {done} of {questions.length}
        </span>
      </h2>
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-1">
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
                  "relative grid w-full min-w-0 gap-0.5 overflow-hidden rounded-xl border px-3 py-2 text-left transition-[background-color,border-color,opacity,box-shadow] duration-300",
                  answered
                    ? "card-shadow border-accent/40 bg-surface motion-safe:animate-[lock-in_0.45s_ease-out]"
                    : "border-dashed bg-transparent opacity-55 hover:opacity-80",
                  current === i && "ring-2 ring-accent"
                )}
              >
                {answered && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-accent" />}
                <span className="flex items-center gap-1 truncate text-[0.7rem] font-semibold uppercase tracking-wider text-muted">
                  {answered && <Icon name="check" size={11} strokeWidth={3} className="shrink-0 text-accent" />}
                  <span className="truncate">{q.topic}</span>
                </span>
                <span key={text} className={clsx("truncate text-sm", answered ? "font-semibold motion-safe:animate-[rise-in_0.3s_ease-out]" : "text-muted")}>
                  {answered ? text : "Not answered yet"}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
