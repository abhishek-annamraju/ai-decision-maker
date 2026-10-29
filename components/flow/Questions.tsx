"use client";

import { useRef, useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Stage } from "@/components/ui/Stage";
import { NOT_SURE, NOT_SURE_LABEL, isAnswered, type Answer, type Answers, type Question } from "@/lib/flow/questions";

/**
 * Step 3: the questions Nex wrote for this idea, one at a time. Nex's pick is pre-selected; Next keeps
 * it, or the user chooses another. Single-choice questions: a mouse or touch pick moves on by itself
 * (except on the last question, which starts the planning); keyboard users choose with the arrow keys
 * and press Next. Multi-choice questions use checkboxes and always wait for Next.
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
  onAnswer: (index: number, value: Answer) => void;
  onIndex: (index: number) => void;
  onDone: () => void;
}) {
  const i = Math.min(Math.max(index, 0), questions.length - 1);
  const q = questions[i];
  const answered = isAnswered(answers[i]);
  // A multi-choice draft: ticks the user is still making, kept until Next.
  const [draft, setDraft] = useState<{ q: number; value: Answer } | null>(null);
  const selected: Answer = draft?.q === i ? draft.value : answered ? answers[i]! : q.suggested;
  const pending = !answered && draft?.q !== i;
  const last = i === questions.length - 1;
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  const go = (to: number) => {
    setDraft(null);
    onIndex(to);
  };
  const next = () => {
    onAnswer(i, selected);
    if (last) onDone();
    else go(i + 1);
  };
  const toggle = (value: number) => {
    let chosen: Answer;
    if (value === NOT_SURE) chosen = selected.includes(NOT_SURE) ? [] : [NOT_SURE];
    else {
      const base = selected.filter((v) => v !== NOT_SURE);
      chosen = base.includes(value) ? base.filter((v) => v !== value) : [...base, value].sort((a, b) => a - b);
    }
    setDraft({ q: i, value: chosen });
    if (chosen.length) onAnswer(i, chosen);
  };

  const options = [...q.options.map((o, j) => ({ value: j, label: o.label })), { value: NOT_SURE, label: NOT_SURE_LABEL }];

  return (
    <Stage className="min-w-0 bg-surface/90 backdrop-blur">
      <NexSays
        moment={
          pending
            ? { emotion: "wink", line: q.multi ? "I’ve ticked what usually applies. Keep it with Next, or change it." : "My pick is marked. Keep it with Next, or choose another." }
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
          <span className="mt-1 block text-sm text-muted">
            {q.why}
            {q.multi && <span className="font-semibold text-foreground"> Pick all that apply.</span>}
          </span>
        </legend>

        <div className="grid gap-1.5 sm:grid-cols-2">
          {options.map((o) => {
            const on = selected.includes(o.value);
            const pick = q.suggested.includes(o.value);
            return (
              <label
                key={o.value}
                onClick={(e) => {
                  if (q.multi) return;
                  // A real click or tap (detail > 0) confirms and moves on; keyboard selection does not.
                  if (e.detail === 0) return;
                  if (pending && on) onAnswer(i, [o.value]); // confirming Nex's pick fires no change event
                  if (last) return;
                  if (advance.current) clearTimeout(advance.current);
                  advance.current = setTimeout(() => go(i + 1), 280);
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
                  type={q.multi ? "checkbox" : "radio"}
                  name={`q${i}`}
                  value={o.value}
                  checked={on}
                  onChange={() => (q.multi ? toggle(o.value) : onAnswer(i, [o.value]))}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={clsx(
                    "grid size-4 shrink-0 place-items-center border-2",
                    q.multi ? "rounded-[4px]" : "rounded-full",
                    on ? "border-accent" : "border-border",
                    on && q.multi && "bg-accent text-accent-contrast"
                  )}
                >
                  {on && (q.multi ? <Icon name="check" size={10} strokeWidth={3.5} /> : <span className="size-2 rounded-full bg-accent" />)}
                </span>
                <span className="min-w-0 flex-1">{o.label}</span>
                {pick && <span className="shrink-0 text-xs font-normal text-accent">Nex’s pick</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="no-print mt-5 flex flex-wrap items-center gap-2.5">
        <Button variant="secondary" onClick={() => go(i - 1)} disabled={i === 0}>
          <Icon name="back" size={15} /> Back
        </Button>
        <Button onClick={next} disabled={selected.length === 0}>
          {last ? "Find where AI fits" : "Next"} <Icon name="arrow" size={15} />
        </Button>
      </div>
    </Stage>
  );
}
