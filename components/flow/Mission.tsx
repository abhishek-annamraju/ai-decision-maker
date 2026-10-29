import { Nex } from "@/components/nex/Nex";
import type { NexEmotion } from "@/lib/nex";

/**
 * The mission card beside the plan and the tech stack: what the idea is, and Nex's one-line take on
 * the step. On phones it shrinks to a strip above the cards.
 */
export function Mission({ title, idea, line, emotion = "search" }: { title: string; idea: string; line?: string; emotion?: NexEmotion }) {
  return (
    <aside aria-label="Your mission" className="card-shadow relative min-w-0 overflow-hidden rounded-2xl border bg-surface/95 p-4 backdrop-blur lg:sticky lg:top-4">
      <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1" />
      <div className="flex items-start gap-3 lg:block">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your mission</p>
          <p className="mt-1 text-balance font-display text-xl font-semibold leading-tight">{title}</p>
        </div>
        <Nex emotion={emotion} size={64} className="lg:my-3 lg:!block lg:mx-auto" />
      </div>
      <p className="mt-2 text-sm text-muted">{idea}</p>
      {line && (
        <p className="mt-3 rounded-xl rounded-tl-md border border-accent/25 bg-accent-soft px-3 py-2 text-sm">
          <span className="sr-only">Nex says: </span>
          {line}
        </p>
      )}
    </aside>
  );
}
