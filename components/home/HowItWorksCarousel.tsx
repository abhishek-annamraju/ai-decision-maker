"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { clsx } from "clsx";
import { Nex } from "@/components/game/Nex";
import { Meters } from "@/components/game/Meters";
import { Icon } from "@/components/ui/Icon";
import { LadderHero } from "@/components/viz/LadderHero";
import { METERS, TIERS, TIER_INDEX } from "@/lib/catalog";
import { noModelSteps } from "@/lib/engine";
import type { NexEmotion } from "@/lib/nex";
import {
  agentVsAutomation,
  brokenDown,
  finished,
  finishedCost,
  finishedMeters,
  finishedVerdict,
  hostingCard,
  hostingChoice,
  showcaseMission as mission,
} from "@/lib/showcase";
import { TIER_CLASSES } from "@/lib/theme";
import { useHasMounted } from "@/lib/useHasMounted";

const ADVANCE_MS = 6000;
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

interface Slide {
  title: string;
  caption: string;
  nex: NexEmotion;
  body: ReactNode;
}

const SLIDES: Slide[] = [
  {
    title: "Pick a mission",
    caption: "A real internal idea, with its volume and budget.",
    nex: "listen",
    body: (
      <div className="grid gap-3">
        <p className="font-display text-xl font-semibold leading-snug">{mission.title}</p>
        <blockquote className="rounded-xl border-l-4 border-accent bg-surface-2 px-3 py-2 text-sm italic">
          “{mission.persona.quote}”
          <span className="mt-1 block not-italic text-muted">
            {mission.persona.name}, {mission.persona.role}
          </span>
        </blockquote>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full border bg-surface px-3 py-1">
            <span className="font-mono font-semibold">{mission.volume.amount.toLocaleString("en-US")}</span>{" "}
            <span className="text-muted">{mission.volume.unit}</span>
          </span>
          <span className="rounded-full border bg-surface px-3 py-1">
            <span className="font-mono font-semibold">{usd(mission.budgetMonthly)}</span>
            <span className="text-muted"> / month budget</span>
          </span>
        </div>
        <ul className="grid gap-1 text-sm text-muted">
          {mission.today.slice(1, 3).map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden="true">•</span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    title: "Break it down",
    caption: "Put each step on the lowest rung that does the job.",
    nex: "think",
    body: (
      <div className="grid gap-3">
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
          {mission.steps.map((s) => {
            const t = brokenDown.stepTiers[s.id]!;
            return (
              <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg border bg-surface px-2.5 py-1.5 text-sm">
                <span className="min-w-0 truncate">{s.name}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                  <span className={clsx("h-2 w-4 rounded-full", TIER_CLASSES[t].solid)} aria-hidden="true" />
                  {TIERS[TIER_INDEX[t]].short}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="text-sm font-semibold text-success">
          {noModelSteps(mission, brokenDown)} of {mission.steps.length} steps need no model
        </p>
      </div>
    ),
  },
  {
    title: "Climb only as high as you must",
    caption: `Each rung costs more to run. An agent costs ${agentVsAutomation}× an automation, per task.`,
    nex: "idea",
    body: <LadderHero />,
  },
  {
    title: "Pull the levers",
    caption: "Data rules, hosting, geopolitics, cost and people push back. Every choice moves the meters.",
    nex: "surprised",
    body: (
      <div className="grid gap-2.5">
        <p className="text-sm text-muted">
          The bid contains <strong className="text-foreground">CUI</strong>. {hostingCard.title}
        </p>
        {hostingChoice.locked.map(({ option, reason }) => (
          <div key={option.id} className="rounded-lg border px-3 py-2 text-sm opacity-70">
            <span className="font-semibold">{option.label}</span>
            <span className="block font-semibold text-danger">
              <span aria-hidden="true">🔒 </span>
              {reason}
            </span>
          </div>
        ))}
        <div className="rounded-lg border border-accent bg-accent-soft px-3 py-2 text-sm ring-1 ring-inset ring-accent">
          <span className="font-semibold">{hostingChoice.option.label}</span>
          <span className="block text-xs font-bold uppercase tracking-wider text-success">Recommended</span>
        </div>
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {METERS.filter((x) => hostingChoice.after[x.id] !== hostingChoice.before[x.id]).map((x) => {
            const b = hostingChoice.before[x.id];
            const a = hostingChoice.after[x.id];
            const better = x.higherIsBetter ? a > b : a < b;
            return (
              <li key={x.id} className="inline-flex items-center gap-1 rounded-full border bg-surface px-2 py-1">
                <Icon name={x.id} size={12} className="text-muted" />
                {x.name} <span className="font-mono">{b}→{a}</span>
                <span className={clsx("font-semibold", better ? "text-success" : "text-danger")}>{better ? "better" : "worse"}</span>
              </li>
            );
          })}
          <li className="inline-flex items-center gap-1 rounded-full border bg-surface px-2 py-1">
            <Icon name="coins" size={12} className="text-muted" />
            <span className="font-mono">+{usd(hostingChoice.costAfter - hostingChoice.costBefore)}</span>/month
          </li>
        </ul>
      </div>
    ),
  },
  {
    title: "Get the debrief",
    caption: "A verdict, five meters, the monthly cost and a decision record to share.",
    nex: "star",
    body: (
      <div className="grid gap-3">
        <p className="font-display text-xl font-semibold text-success">{finishedVerdict.headline}</p>
        <Meters values={finishedMeters} framed={false} compact />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span>
            <span className="font-mono font-semibold">{usd(finishedCost.total)}</span>
            <span className="text-muted">/month of {usd(mission.budgetMonthly)}</span>
          </span>
          <span>
            <span className="font-mono font-semibold">{finished.build.guardrails.length}</span>
            <span className="text-muted"> guardrails</span>
          </span>
        </div>
      </div>
    ),
  },
];

/**
 * "How it works" in the hero: the flow of a mission in five slides, each a miniature of the real
 * screen computed by the engine. Follows the WAI-ARIA carousel pattern: a rotation control, previous/
 * next buttons and a picker; rotation pauses on hover or focus and never starts under reduced motion.
 */
export function HowItWorksCarousel() {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false); // hover or keyboard focus inside
  const swipe = useRef<number | null>(null);
  const rotating = mounted && !reduce && playing && !held;

  const go = useCallback((i: number) => setIndex((i + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    if (!rotating) return;
    const t = setTimeout(() => go(index + 1), ADVANCE_MS);
    return () => clearTimeout(t);
  }, [rotating, index, go]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="How a mission works"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false);
      }}
      className="card-shadow min-w-0 rounded-3xl border border-white/40 bg-surface/85 p-4 backdrop-blur-md sm:p-5 dark:border-border"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">How it works</p>
        <div className="flex items-center gap-1">
          {/* Only after hydration: the motion preference is unknown on the server. */}
          {mounted && !reduce && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pause slides" : "Play slides"}
              className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
            >
              {playing ? (
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  <path d="M7 5l12 7-12 7z" />
                </svg>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous step"
            className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Icon name="arrow" size={16} className="rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next step"
            className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>

      {/* All slides share one grid cell, so the box is always as tall as the tallest slide: no jumps. */}
      <div
        className="grid min-w-0 touch-pan-y"
        aria-live={rotating ? "off" : "polite"}
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipe.current === null) return;
          const dx = e.clientX - swipe.current;
          swipe.current = null;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }}
      >
        {SLIDES.map((s, i) => {
          const active = i === index;
          return (
            <motion.div
              key={s.title}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${SLIDES.length}: ${s.title}`}
              inert={!active}
              initial={false}
              animate={{ opacity: active ? 1 : 0, x: !mounted || reduce || active ? 0 : i < index ? -16 : 16 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className={clsx("[grid-area:1/1] flex min-w-0 flex-col gap-3", !active && "pointer-events-none")}
            >
              <div className="flex items-start gap-3">
                <Nex emotion={s.nex} size={48} />
                <div>
                  <p className="text-xs font-semibold text-muted">
                    Step {i + 1} of {SLIDES.length}
                  </p>
                  <p className="font-display text-2xl font-semibold leading-tight">{s.title}</p>
                  <p className="mt-0.5 text-sm text-muted">{s.caption}</p>
                </div>
              </div>
              <div className="min-w-0 rounded-2xl bg-surface-2/60 p-3 sm:p-4">{s.body}</div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-1.5" role="group" aria-label="Choose a step">
        {SLIDES.map((s, i) => {
          const active = i === index;
          return (
            <button
              key={s.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Step ${i + 1}: ${s.title}`}
              aria-current={active ? "true" : undefined}
              className="group flex h-6 flex-1 items-center"
            >
              <span className={clsx("relative block h-1.5 w-full overflow-hidden rounded-full", active ? "bg-accent/25" : "bg-foreground/15 group-hover:bg-foreground/30")}>
                {active && (
                  <span
                    key={`${index}-${rotating}`}
                    className={clsx("absolute inset-y-0 left-0 rounded-full bg-accent", rotating ? "carousel-progress" : "w-full")}
                    style={rotating ? { animationDuration: `${ADVANCE_MS}ms` } : undefined}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
