"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MAX_STEPS, STEP_NAME_MAX } from "@/lib/flow/schema";
import type { SubStep } from "@/lib/flow/store";

/** Step 2: keep the sub-steps that apply, drop the rest, add any Nex missed. One card per sub-step. */
export function SubSteps({
  subSteps,
  onChange,
  onNext,
}: {
  subSteps: SubStep[];
  onChange: (next: SubStep[]) => void;
  onNext: () => void;
}) {
  const [draft, setDraft] = useState("");
  const chosen = subSteps.filter((s) => s.chosen).length;
  const full = chosen >= MAX_STEPS;
  const found = subSteps.filter((s) => !s.custom).length;

  const add = () => {
    const name = draft.trim();
    if (!name || full) return;
    onChange([...subSteps, { name, detail: "", icon: "edit", chosen: true, custom: true }]);
    setDraft("");
  };

  return (
    <section aria-labelledby="steps-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <header className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">Step 2 of 6</p>
          <h2 id="steps-title" className="mt-1 text-balance font-display text-xl font-semibold leading-tight sm:text-2xl">
            Break it into sub-steps
          </h2>
          <p className="mt-1 text-sm text-muted">Tick the ones that apply. You’ll pick the level of AI for each later.</p>
        </div>
        <NexSays moment={{ emotion: "nerd", line: `I found ${found} sub-steps. Keep the ones that apply and add any I missed.` }} size={48} />
      </header>

      <fieldset className="min-w-0">
        <legend className="sr-only">Sub-steps to plan</legend>
        <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {subSteps.map((s, i) => (
            <li key={`${i}-${s.name}`} className="relative min-w-0">
              <label
                className={clsx(
                  "card-shadow flex h-full cursor-pointer flex-col gap-1.5 rounded-2xl border-2 bg-surface/95 p-3.5 backdrop-blur transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                  s.chosen ? "border-accent/60" : "border-transparent opacity-75 hover:opacity-100"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={s.chosen}
                    disabled={!s.chosen && full}
                    onChange={() => onChange(subSteps.map((x, j) => (j === i ? { ...x, chosen: !x.chosen } : x)))}
                    className="size-5 shrink-0 accent-[var(--accent)]"
                  />
                  <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                    {i + 1}
                  </span>
                  <span
                    aria-hidden="true"
                    className={clsx("ml-auto grid size-9 place-items-center rounded-xl", s.chosen ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted")}
                  >
                    <Icon name={s.icon} size={18} />
                  </span>
                </span>
                <span className="text-sm font-semibold leading-snug">{s.name}</span>
                {s.detail && <span className="text-xs text-muted">{s.detail}</span>}
                {s.custom && <span className="mt-auto text-xs font-semibold text-accent">Added by you</span>}
              </label>
              {s.custom && (
                <button
                  type="button"
                  onClick={() => onChange(subSteps.filter((_, j) => j !== i))}
                  aria-label={`Remove “${s.name}”`}
                  className="absolute bottom-2 right-2 grid size-9 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-foreground"
                >
                  <Icon name="x" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </fieldset>

      <form
        className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-accent/40 bg-surface/80 p-3 backdrop-blur"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast">
          <Icon name="plus" size={18} />
        </span>
        <label htmlFor="add-step" className="sr-only">
          Add a sub-step
        </label>
        <input
          id="add-step"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={STEP_NAME_MAX}
          disabled={full}
          placeholder={full ? `Up to ${MAX_STEPS} sub-steps` : "Add a sub-step Nex missed"}
          className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
        <Button type="submit" variant="secondary" disabled={!draft.trim() || full}>
          Add
        </Button>
      </form>

      <div className="no-print flex flex-wrap items-center justify-between gap-2.5">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-surface/90 px-5 text-sm font-semibold transition hover:border-accent">
          <Icon name="back" size={15} /> Change idea
        </Link>
        <span className="flex items-center gap-3">
          <span className="text-sm text-muted">{chosen} selected</span>
          <Button onClick={onNext} disabled={chosen === 0}>
            Next: a few questions <Icon name="arrow" size={15} />
          </Button>
        </span>
      </div>
    </section>
  );
}
