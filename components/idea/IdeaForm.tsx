"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Icon } from "@/components/ui/Icon";
import { IDEA_MAX, IDEA_MIN } from "@/lib/idea/schema";

const EXAMPLES = [
  "Auto-match supplier invoices to purchase orders",
  "Summarise weekly project status reports for leadership",
  "Route customer support tickets to the right team",
];

/** "Tell your idea": the visitor's own idea goes to /idea, where Nex's agents plan it. */
export function IdeaForm({ initial = "", size = "hero" }: { initial?: string; size?: "hero" | "page" }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const trimmed = text.trim();

  const submit = (idea: string) => {
    const value = idea.trim();
    if (value.length < IDEA_MIN) {
      setError(`Add a little more detail (at least ${IDEA_MIN} characters).`);
      return;
    }
    setError(null);
    router.push(`/idea?q=${encodeURIComponent(value)}`);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(text);
      }}
      noValidate
    >
      <label htmlFor="idea" className="mb-2 block text-sm font-semibold">
        Tell your idea <span className="font-normal text-muted">· Nex will help you plan the project’s AI requirements</span>
      </label>
      <div
        className={clsx(
          "card-shadow flex items-center gap-2 rounded-2xl border bg-surface/95 p-1.5 pl-3.5 backdrop-blur focus-within:ring-2 focus-within:ring-accent",
          error && "border-danger"
        )}
      >
        <Icon name="idea" size={18} className="shrink-0 text-accent" />
        <input
          id="idea"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          maxLength={IDEA_MAX}
          placeholder="e.g. Auto-match supplier invoices to purchase orders"
          aria-invalid={!!error}
          aria-describedby={error ? "idea-error" : undefined}
          className={clsx("min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted", size === "page" ? "py-3 text-base" : "py-2.5")}
        />
        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-contrast transition hover:bg-accent/90"
        >
          Check it
          <Icon name="arrow" size={15} />
        </button>
      </div>
      {error ? (
        <p id="idea-error" role="alert" className="mt-1.5 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          Try:
          {EXAMPLES.slice(0, size === "page" ? 3 : 1).map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setText(ex);
                submit(ex);
              }}
              className="rounded-full border bg-surface/80 px-2 py-0.5 text-foreground/80 transition hover:border-accent hover:text-foreground"
            >
              {ex}
            </button>
          ))}
          {trimmed.length > IDEA_MAX - 40 && (
            <span className="ml-auto font-mono">
              {trimmed.length}/{IDEA_MAX}
            </span>
          )}
        </p>
      )}
    </form>
  );
}
