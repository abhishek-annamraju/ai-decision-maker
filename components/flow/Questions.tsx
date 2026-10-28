"use client";

import { useRef } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Stage } from "@/components/ui/Stage";
import { NOT_SURE, visibleQuestions, type Answers, type QuestionId } from "@/lib/flow/questions";

/**
 * Step 3: one multiple-choice question per decision lever, one at a time. Nex's guesses are
 * pre-selected and marked. A mouse or touch pick moves on by itself; keyboard users choose with the
 * arrow keys and press Next, so arrowing through options never skips a question.
 */
export function Questions({
  answers,
  guesses,
  index,
  onAnswer,
  onIndex,
  onDone,
}: {
  answers: Answers;
  guesses: Answers;
  index: number;
  onAnswer: (id: QuestionId, value: string) => void;
  onIndex: (i: number) => void;
  onDone: () => void;
}) {
  const questions = visibleQuestions(answers);
  const i = Math.min(index, questions.length - 1);
  const q = questions[i];
  const answer = answers[q.id];
  const last = i === questions.length - 1;
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  const next = () => (last ? onDone() : onIndex(i + 1));
  const guessed = answer !== undefined && guesses[q.id] === answer;

  return (
    <Stage>
      <NexSays
        moment={
          guessed
            ? { emotion: "wink", line: "I guessed this one from your idea. Change it if I’m wrong." }
            : { emotion: "listen", line: "A few quick questions about the idea as a whole." }
        }
        className="mb-4"
      />

      {/* Progress: one segment per question, each a shortcut back to it. */}
      <ol className="mb-4 flex gap-1" aria-label="Questions">
        {questions.map((x, j) => (
          <li key={x.id} className="flex-1">
            <button
              type="button"
              onClick={() => onIndex(j)}
              aria-label={`Question ${j + 1}: ${x.lever}${answers[x.id] ? " (answered)" : ""}`}
              aria-current={j === i ? "step" : undefined}
              className="block w-full py-2"
            >
              <span
                className={clsx(
                  "block h-1.5 rounded-full transition-colors",
                  j === i ? "bg-accent" : answers[x.id] ? "bg-accent/40" : "bg-foreground/15"
                )}
              />
            </button>
          </li>
        ))}
      </ol>

      <fieldset key={q.id} className="motion-safe:animate-[rise-in_0.25s_ease-out]">
        <legend className="mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            {i + 1} of {questions.length} · {q.lever}
          </span>
          <span className="mt-1 block font-display text-xl font-semibold leading-tight">{q.ask}</span>
          <span className="mt-1 block text-sm text-muted">{q.why}</span>
        </legend>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {[...q.options, NOT_SURE].map((o) => {
            const on = answer === o.id;
            return (
              <label
                key={o.id}
                onClick={(e) => {
                  // A real click or tap (detail > 0) moves on; keyboard selection does not. The last
                  // question waits for "Find where AI fits", since that starts the planning.
                  if (e.detail === 0 || last) return;
                  if (advance.current) clearTimeout(advance.current);
                  advance.current = setTimeout(next, 280);
                }}
                className={clsx(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                  on ? "border-accent bg-accent-soft font-semibold" : "bg-surface hover:border-accent/40",
                  o.id === NOT_SURE.id && !on && "text-muted"
                )}
              >
                <input
                  type="radio"
                  name={q.id}
                  value={o.id}
                  checked={on}
                  onChange={() => onAnswer(q.id, o.id)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={clsx("grid size-4 shrink-0 place-items-center rounded-full border-2", on ? "border-accent" : "border-border")}
                >
                  {on && <span className="size-2 rounded-full bg-accent" />}
                </span>
                <span className="min-w-0 flex-1">{o.label}</span>
                {on && guesses[q.id] === o.id && <span className="shrink-0 text-xs font-normal text-accent">Nex’s guess</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="no-print mt-5 flex flex-wrap items-center gap-2.5">
        <Button variant="secondary" onClick={() => onIndex(i - 1)} disabled={i === 0}>
          <Icon name="back" size={15} /> Back
        </Button>
        <Button onClick={next} disabled={!answer}>
          {last ? "Find where AI fits" : "Next"} <Icon name="arrow" size={15} />
        </Button>
      </div>
    </Stage>
  );
}
