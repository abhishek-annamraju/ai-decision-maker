"use client";

import { useRef, useState } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { NOT_SURE, NOT_SURE_LABEL, ORDERED_LEVERS, isAnswered, type Answer, type Answers, type Question } from "@/lib/flow/questions";

/** Growing amounts read cool to warm: a little, some, a lot, the most. */
const STACK_TONES = ["bg-tier-automation", "bg-accent", "bg-warning", "bg-danger"];

/**
 * A small picture beside each option. Ordered questions (volume, budget, cost of a mistake) show a
 * stack that grows from option to option; others show the question's icon; "Not sure" shows a
 * question mark. Decorative: the option text carries the meaning.
 */
function OptionArt({ q, index, on }: { q: Question; index: number; on: boolean }) {
  if (index === NOT_SURE) return <Art icon="help" on={on} />;
  if (ORDERED_LEVERS.includes(q.lever)) {
    const n = q.options.length;
    const tone = STACK_TONES[Math.min(STACK_TONES.length - 1, Math.round((index / Math.max(1, n - 1)) * (STACK_TONES.length - 1)))];
    return (
      <span aria-hidden="true" className="relative ml-auto h-10 w-12 shrink-0">
        {Array.from({ length: index + 1 }, (_, k) => (
          <span
            key={k}
            className={clsx("absolute h-8 w-7 rounded-md border-2 border-surface shadow-sm", tone, k < index && "opacity-60")}
            style={{ right: `${k * 5}px`, top: `${(index - k) * 2}px` }}
          />
        ))}
      </span>
    );
  }
  return <Art icon={q.icon} on={on} />;
}

function Art({ icon, on }: { icon: IconName; on: boolean }) {
  return (
    <span aria-hidden="true" className={clsx("ml-auto grid size-11 shrink-0 place-items-center rounded-xl", on ? "bg-surface text-accent" : "bg-surface-2 text-muted")}>
      <Icon name={icon} size={22} />
    </span>
  );
}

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
    <section className="card-shadow min-w-0 rounded-3xl border bg-surface/95 p-5 backdrop-blur sm:p-7">
      <fieldset key={i} className="min-w-0 motion-safe:animate-[rise-in_0.25s_ease-out]">
        <legend className="block w-full">
          <span className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted">
              Question {i + 1} of {questions.length}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
              <Icon name={q.icon} size={14} /> {q.topic}
            </span>
          </span>
          <span className="mt-4 block text-balance font-display text-2xl font-semibold leading-tight sm:text-3xl">{q.ask}</span>
          <span className="mt-2 block text-base text-muted">
            {q.why}
            {q.multi && <span className="font-semibold text-foreground"> Pick all that apply.</span>}
          </span>
        </legend>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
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
                  "relative flex min-h-20 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-base transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                  on && pending && "border-dashed border-accent bg-accent-soft/50",
                  on && !pending && "border-accent bg-accent-soft font-semibold",
                  !on && "border-border bg-surface hover:border-accent/50",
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
                    "grid size-5 shrink-0 place-items-center border-2",
                    q.multi ? "rounded-md" : "rounded-full",
                    on ? "border-accent" : "border-border",
                    on && q.multi && "bg-accent text-accent-contrast"
                  )}
                >
                  {on && (q.multi ? <Icon name="check" size={12} strokeWidth={3.5} /> : <span className="size-2.5 rounded-full bg-accent" />)}
                </span>
                <span className="min-w-0 flex-1">{o.label}</span>
                <OptionArt q={q} index={o.value} on={on} />
                {pick && (
                  <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-accent-contrast shadow-sm">
                    <Icon name="star" size={11} /> Nex’s pick
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {pending && <p className="mt-3 text-sm text-muted">Nex’s pick is marked from what’s typical for ideas like yours. Next keeps it.</p>}

      <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t pt-5">
        <Button variant="secondary" onClick={() => go(i - 1)} disabled={i === 0}>
          <Icon name="back" size={15} /> Back
        </Button>
        <Button onClick={next} disabled={selected.length === 0}>
          {last ? "Find where AI fits" : "Next"} <Icon name="arrow" size={15} />
        </Button>
      </div>
    </section>
  );
}
