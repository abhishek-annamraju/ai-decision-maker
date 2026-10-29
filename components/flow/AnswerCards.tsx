"use client";

import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { answerText, isAnswered, type Answers, type Question } from "@/lib/flow/questions";

/**
 * One compact row per question. Rows start greyed and lock in with their value once answered, so the
 * user sees the facts of the idea settle as they go. Each row is a shortcut back to its question.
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
  return (
    <ol className="grid gap-1">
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
                "flex w-full min-w-0 items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs transition-[background-color,border-color,opacity] duration-300",
                answered ? "border-accent/25 bg-surface motion-safe:animate-[lock-in_0.45s_ease-out]" : "border-dashed bg-transparent opacity-55 hover:opacity-80",
                current === i && "ring-2 ring-accent"
              )}
            >
              <span aria-hidden="true" className={clsx("grid size-5 shrink-0 place-items-center rounded-md", answered ? "bg-accent text-accent-contrast" : "bg-surface-2 text-muted")}>
                <Icon name={answered ? "check" : q.icon} size={answered ? 11 : 12} strokeWidth={answered ? 3 : 1.8} />
              </span>
              <span className="w-24 shrink-0 truncate text-muted">{q.topic}</span>
              <span key={text} className={clsx("min-w-0 flex-1 truncate", answered ? "font-semibold motion-safe:animate-[rise-in_0.3s_ease-out]" : "text-muted")}>
                {answered ? text : "—"}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
