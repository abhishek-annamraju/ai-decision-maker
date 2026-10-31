"use client";

import type { ReactNode } from "react";
import { clsx } from "clsx";
import { Nex } from "@/components/nex/Nex";
import { SplitBar, TONE, tint } from "@/components/demo/DecisionStory";
import { Icon } from "@/components/ui/Icon";
import {
  BIDS,
  DECISIONS,
  DECISION_INFO,
  GROUP_ICONS,
  GROUP_QUESTION,
  GROUP_TITLE,
  STORY,
  STORY_CONTEXT,
  STORY_HOOK,
  STORY_IDEA,
  STORY_SITE,
  STORY_TAKEAWAY,
  SURPRISES,
  factorName,
  stateAfter,
  type DecisionKey,
} from "@/lib/demo/decisions";
import { GROUP_NAMES } from "@/lib/flow/questions";

/** One LinkedIn carousel page: 1080 × 1350 (4:5), the size LinkedIn shows largest in the feed. */
export const SLIDE = { w: 1080, h: 1350 };

function Slide({ n, of, children, className }: { n: number; of: number; children: ReactNode; className?: string }) {
  return (
    <section
      data-slide={n}
      aria-label={`Slide ${n} of ${of}`}
      className={clsx("story-slide relative flex flex-col overflow-hidden bg-background px-20 pb-16 pt-14 text-foreground", className)}
      style={{ width: SLIDE.w, height: SLIDE.h }}
    >
      <header className="flex items-center justify-between text-xl font-semibold text-muted">
        <span className="inline-flex items-center gap-3">
          <span className="ladder-mark size-7 rounded-md" aria-hidden="true" /> How Nex decides
        </span>
        <span className="font-mono tabular-nums">
          {n} / {of}
        </span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <footer className="flex items-center justify-between text-lg text-muted">
        <span>AI Fit Check · {STORY_SITE}</span>
        {n < of && (
          <span className="inline-flex items-center gap-2 font-semibold text-accent">
            Swipe <Icon name="arrow" size={20} />
          </span>
        )}
      </footer>
    </section>
  );
}

/** Where the story is: six areas, the current one lit, those before it ticked. */
function Progress({ at }: { at: number }) {
  return (
    <ol aria-label="Factor areas" className="flex gap-2">
      {STORY.map((s, i) => (
        <li
          key={s.group}
          className={clsx("flex flex-1 items-center gap-2 rounded-full px-3 py-2 text-base font-semibold", i > at && "opacity-40")}
          style={tint(s.group, i === at ? 22 : 8)}
        >
          <span className="size-3 shrink-0 rounded-full" style={{ background: TONE[s.group] }} />
          <span className="truncate">{GROUP_TITLE[s.group]}</span>
          {i < at && <Icon name="check" size={16} strokeWidth={3} className="ml-auto shrink-0" />}
        </li>
      ))}
    </ol>
  );
}

function DecisionCard({ k, after, highlight, compact }: { k: DecisionKey; after: number; highlight?: boolean; compact?: boolean }) {
  const d = stateAfter(after)[k];
  const g = d?.by.at(-1);
  return (
    <div
      className={clsx("grid content-start rounded-3xl border-2 bg-surface", compact ? "gap-1.5 p-5" : "gap-2 p-6", !d && "border-dashed")}
      style={{ borderColor: highlight && g ? TONE[g] : d && g ? `color-mix(in srgb, ${TONE[g]} 35%, var(--border))` : "var(--border)" }}
    >
      <p className="flex items-center gap-2 text-lg font-semibold text-muted">
        <Icon name={DECISION_INFO[k].icon} size={20} /> {DECISION_INFO[k].name}
      </p>
      {d ? (
        <>
          <p className={clsx("font-semibold leading-tight", compact ? "text-2xl" : "text-[1.7rem]", k === "cost" && "font-mono")}>{d.value}</p>
          {highlight && d.was && <p className={clsx("text-muted line-through", compact ? "text-base" : "text-lg")}>{d.was}</p>}
          {d.split && <SplitBar s={d.split} large />}
          <p className={clsx("leading-snug text-muted", compact ? "text-base" : "text-lg")}>{d.why}</p>
        </>
      ) : (
        <p className="text-lg text-muted">Not decided yet</p>
      )}
    </div>
  );
}

/**
 * The /dummy story as a LinkedIn carousel: the hook, the idea, one slide per factor area with what it
 * decided, the three surprises, all seven decisions, and the takeaway. Printed to a PDF by
 * `npm run export:dummy`; on screen the slides are shown smaller, one under another.
 */
export function StoryCarousel() {
  const of = STORY.length + 5;
  const final = stateAfter(STORY.length);
  return (
    <div className="story-deck mx-auto grid w-fit gap-6">
      <style>{`
        @page { size: ${SLIDE.w}px ${SLIDE.h}px; margin: 0; }
        .story-deck { zoom: 0.33; }
        @media (min-width: 640px) { .story-deck { zoom: 0.5; } }
        @media print {
          html, body { background: var(--background); }
          main { padding: 0 !important; max-width: none !important; }
          .story-deck { zoom: 1; gap: 0; }
          .story-slide { break-after: page; }
        }
      `}</style>

      <Slide n={1} of={of} className="justify-between">
        <div className="mt-24 grid gap-10">
          <p className="text-2xl font-semibold uppercase tracking-wider text-accent">An AI decision, step by step</p>
          <h1 className="font-display text-[6.2rem] font-semibold leading-[1.02]">{STORY_HOOK}</h1>
          <p className="max-w-3xl text-3xl leading-snug text-muted">Seven decisions. Six factor areas. One idea. And the right amount of AI, which isn&rsquo;t &ldquo;everywhere&rdquo;.</p>
        </div>
        <div className="mb-10 flex items-end justify-between">
          <Nex emotion="think" size={220} />
          <p className="mb-6 text-2xl font-semibold text-muted">A fictional firm · real arithmetic</p>
        </div>
      </Slide>

      <Slide n={2} of={of}>
        <div className="mt-14 grid gap-6">
          <p className="text-2xl font-semibold uppercase tracking-wider text-muted">The idea</p>
          <h2 className="font-display text-6xl font-semibold leading-tight">&ldquo;{STORY_IDEA}&rdquo;</h2>
          <p className="text-3xl leading-snug text-muted">
            {STORY_CONTEXT.split(" · ")[0]}: about {BIDS.total} bids a year, each with hundreds of questions. {BIDS.secret} of them hold secret government information.
          </p>
        </div>
        <p className="mb-5 mt-14 text-3xl font-semibold">Seven decisions to make</p>
        <div className="grid grid-cols-2 gap-4">
          {DECISIONS.map((k) => (
            <p key={k} className="flex items-center gap-3 rounded-2xl border-2 border-dashed bg-surface px-6 py-5 text-2xl font-semibold">
              <Icon name={DECISION_INFO[k].icon} size={26} /> {DECISION_INFO[k].name}
            </p>
          ))}
        </div>
      </Slide>

      {STORY.map((s, i) => {
        const changed = Object.keys(s.changes) as DecisionKey[];
        // Areas that change three or more decisions get tighter spacing, so every slide fits its page.
        const busy = changed.length > 2;
        return (
          <Slide key={s.group} n={i + 3} of={of}>
            <div className={clsx("mt-10 grid", busy ? "gap-6" : "gap-8")}>
              <Progress at={i} />
              <div className="flex items-center gap-5">
                <span aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-2xl text-white" style={{ background: TONE[s.group] }}>
                  <Icon name={GROUP_ICONS[s.group]} size={40} />
                </span>
                <div>
                  <p className="text-xl font-semibold uppercase tracking-wider text-muted">
                    Factor area {i + 1} of {STORY.length}
                  </p>
                  <h2 className="font-display text-6xl font-semibold leading-tight">{GROUP_NAMES[s.group]}</h2>
                </div>
              </div>
              <p className="text-[2.4rem] font-semibold leading-tight">{GROUP_QUESTION[s.group]}</p>
              <ul className={clsx("grid", busy ? "gap-2" : "gap-3")}>
                {s.factors.map((f) => (
                  <li key={f.lever} className={clsx("rounded-2xl px-6 text-2xl", busy ? "py-2.5" : "py-4")} style={tint(s.group, 10)}>
                    <span className="font-semibold">{factorName(f.lever)}:</span> {f.note}
                  </li>
                ))}
              </ul>
              <p className="flex items-center gap-3 text-2xl font-semibold text-muted">
                <Icon name="arrow" size={26} className="rotate-90" /> What it decided
              </p>
              <div className={clsx("grid gap-4", changed.length > 1 && "grid-cols-2")}>
                {changed.map((k) => (
                  <DecisionCard key={k} k={k} after={i + 1} highlight compact={busy} />
                ))}
              </div>
            </div>
          </Slide>
        );
      })}

      <Slide n={STORY.length + 3} of={of}>
        <h2 className="mt-16 font-display text-7xl font-semibold leading-tight">Three surprises</h2>
        <ol className="mt-14 grid gap-10">
          {SURPRISES.map((x, i) => (
            <li key={x.title} className="flex gap-8">
              <span className="grid size-24 shrink-0 place-items-center rounded-full bg-accent font-display text-5xl font-semibold text-accent-contrast">{i + 1}</span>
              <div className="grid gap-3">
                <p className="text-[2.6rem] font-semibold leading-tight">{x.title}</p>
                <p className="text-3xl leading-snug text-muted">{x.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Slide>

      <Slide n={STORY.length + 4} of={of}>
        <h2 className="mb-8 mt-10 font-display text-6xl font-semibold leading-tight">All seven, decided</h2>
        <div className="grid grid-cols-2 gap-4">
          {DECISIONS.map((k) => (
            <div key={k} className="grid content-start gap-1.5 rounded-2xl border-2 bg-surface px-6 py-5" style={{ borderColor: `color-mix(in srgb, ${TONE[final[k]!.by.at(-1)!]} 35%, var(--border))` }}>
              <p className="flex items-center gap-2 text-lg font-semibold text-muted">
                <Icon name={DECISION_INFO[k].icon} size={20} /> {DECISION_INFO[k].name}
              </p>
              <p className={clsx("text-2xl font-semibold leading-tight", k === "cost" && "font-mono")}>{final[k]!.value}</p>
              <p className="flex gap-1.5 pt-1" aria-label={`Settled by ${final[k]!.by.map((g) => GROUP_NAMES[g]).join(", ")}`}>
                {[...new Set(final[k]!.by)].map((g) => (
                  <span key={g} className="size-3 rounded-full" style={{ background: TONE[g] }} />
                ))}
              </p>
            </div>
          ))}
        </div>
      </Slide>

      <Slide n={of} of={of} className="justify-between">
        <div className="mt-32 grid gap-12">
          <p className="font-display text-[4.6rem] font-semibold leading-[1.08]">{STORY_TAKEAWAY}</p>
        </div>
        <div className="mb-8 grid gap-8">
          <div className="flex items-center gap-6">
            <Nex emotion="star" size={150} />
            <p className="text-3xl leading-snug">
              Try it on your own idea:
              <br />
              <span className="font-semibold text-accent">{STORY_SITE}</span>
            </p>
          </div>
          <p className="text-lg text-muted">The firm is fictional. Costs are computed by the app from example list prices; check them before buying.</p>
        </div>
      </Slide>
    </div>
  );
}
