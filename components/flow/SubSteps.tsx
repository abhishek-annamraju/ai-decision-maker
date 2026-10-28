"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { NexSays } from "@/components/nex/Nex";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Actions, Stage, StageTitle } from "@/components/ui/Stage";
import { MAX_STEPS, STEP_NAME_MAX } from "@/lib/flow/schema";
import type { SubStep } from "@/lib/flow/store";

/** Step 2: keep the sub-steps that apply, drop the rest, add any Nex missed. */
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

  const add = () => {
    const name = draft.trim();
    if (!name || full) return;
    onChange([...subSteps, { name, detail: "", chosen: true, custom: true }]);
    setDraft("");
  };

  return (
    <Stage>
      <NexSays
        moment={{ emotion: "nerd", line: `I found ${subSteps.filter((s) => !s.custom).length} sub-steps. Keep the ones that apply and add any I missed.` }}
        className="mb-4"
      />
      <StageTitle className="sr-only">Pick the sub-steps</StageTitle>

      <fieldset>
        <legend className="sr-only">Sub-steps to plan</legend>
        <ul className="grid gap-1.5 lg:grid-cols-2">
          {subSteps.map((s, i) => (
            <li key={`${i}-${s.name}`} className="flex items-center gap-2">
              <label
                className={clsx(
                  "flex min-h-12 flex-1 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors",
                  s.chosen ? "border-accent/50 bg-accent-soft/60" : "bg-surface hover:border-accent/40"
                )}
              >
                <input
                  type="checkbox"
                  checked={s.chosen}
                  disabled={!s.chosen && full}
                  onChange={() => onChange(subSteps.map((x, j) => (j === i ? { ...x, chosen: !x.chosen } : x)))}
                  className="size-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-snug">{s.name}</span>
                  {s.detail && <span className="block text-xs text-muted">{s.detail}</span>}
                </span>
                {s.custom && <span className="ml-auto shrink-0 text-xs text-muted">Added by you</span>}
              </label>
              {s.custom && (
                <button
                  type="button"
                  onClick={() => onChange(subSteps.filter((_, j) => j !== i))}
                  aria-label={`Remove “${s.name}”`}
                  className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-foreground"
                >
                  <Icon name="x" size={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      </fieldset>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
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
          className="min-h-11 min-w-0 flex-1 rounded-xl border bg-surface px-3 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
        />
        <Button type="submit" variant="secondary" disabled={!draft.trim() || full}>
          <Icon name="plus" size={15} /> Add
        </Button>
      </form>

      <Actions>
        <Button onClick={onNext} disabled={chosen === 0}>
          Next: a few questions <Icon name="arrow" size={15} />
        </Button>
        <span className="self-center text-sm text-muted">{chosen} selected</span>
      </Actions>
    </Stage>
  );
}
