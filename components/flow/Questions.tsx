"use client";

import { useRef } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Stage } from "@/components/ui/Stage";
import { NOT_SURE, NOT_SURE_LABEL, isAnswered, type Answers, type Question } from "@/lib/flow/questions";

/**
 * Step 3: the questions Nex wrote for this idea, one at a time. Nex's pick is pre-selected; Next keeps
 * it, or the user chooses another. A mouse or touch pick moves on by itself (except on the last
 * question, which starts the planning); keyboard users choose with the arrow keys and press Next.
 */
export function Questions({
  questions,
  answers,
  index,
  onAnswer,
  onIndex,
  onDone,
}: {
  questions: Question[];
  answers: Answers;
  index: number;
  onAnswer: (index: number, value: number) => void;
  onIndex: (index: number) => void;
  onDone: () => void;
}) {
  const i = Math.min(Math.max(index, 0), questions.length - 1);
  const q = questions[i];
  const answer = answers[i];
  const pending = !isAnswered(answer);
  const selected = pending ? q.suggested : answer!;
  const last = i === questions.length - 1;
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  const next = () => {
    if (pending) onAnswer(i, q.suggested);
    if (last) onDone();
    else onIndex(i + 1);
  };

  return (
    <Stage className="min-w-0">
      <NexSays
        moment={
          pending
            ? { emotion: "wink", line: "My pick is marked. Keep it with Next, or choose another." }
            : { emotion: "listen", line: "Got it. Change it any time." }
        }
        className="mb-4"
      />

      <fieldset key={i} className="motion-safe:animate-[rise-in_0.25s_ease-out]">
        <legend className="mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            {i + 1} of {questions.length} · {q.topic}
          </span>
          <span className="mt-1 block font-display text-xl font-semibold leading-tight">{q.ask}</span>
          <span className="mt-1 block text-sm text-muted">{q.why}</span>
        </legend>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {[...q.options.map((o, j) => ({ value: j, label: o.label })), { value: NOT_SURE, label: NOT_SURE_LABEL }].map((o) => {
            const on = selected === o.value;
            const pick = o.value === q.suggested;
            return (
              <label
                key={o.value}
                onClick={(e) => {
                  // A real click or tap (detail > 0) confirms and moves on; keyboard selection does not.
                  if (e.detail === 0) return;
                  if (pending && on) onAnswer(i, o.value); // confirming Nex's pick fires no change event
                  if (last) return;
                  if (advance.current) clearTimeout(advance.current);
                  advance.current = setTimeout(() => onIndex(i + 1), 280);
                }}
                className={clsx(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                  on && pending && "border-dashed border-accent bg-accent-soft/50",
                  on && !pending && "border-accent bg-accent-soft font-semibold",
                  !on && "bg-surface hover:border-accent/40",
                  o.value === NOT_SURE && !on && "text-muted"
                )}
              >
                <input
                  type="radio"
                  name={`q${i}`}
                  value={o.value}
                  checked={on}
                  onChange={() => onAnswer(i, o.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={clsx("grid size-4 shrink-0 place-items-center rounded-full border-2", on ? "border-accent" : "border-border")}
                >
                  {on && <span className="size-2 rounded-full bg-accent" />}
                </span>
                <span className="min-w-0 flex-1">{o.label}</span>
                {pick && <span className="shrink-0 text-xs font-normal text-accent">Nex’s pick</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="no-print mt-5 flex flex-wrap items-center gap-2.5">
        <Button variant="secondary" onClick={() => onIndex(i - 1)} disabled={i === 0}>
          <Icon name="back" size={15} /> Back
        </Button>
        <Button onClick={next}>
          {last ? "Find where AI fits" : "Next"} <Icon name="arrow" size={15} />
        </Button>
      </div>
    </Stage>
  );
}
