import type { ReactNode } from "react";

/** One section of the report: an eyebrow, a title, something optional on the right, then the content. */
export function Section({ id, eyebrow, title, aside, children }: { id: string; eyebrow: string; title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="card-shadow min-w-0 rounded-2xl border bg-surface/95 p-4 backdrop-blur sm:p-5">
      <header className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{eyebrow}</p>
          <h3 id={`${id}-title`} className="mt-0.5 text-balance font-display text-lg font-semibold leading-tight">
            {title}
          </h3>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
