"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { clsx } from "clsx";
import { Nex } from "@/components/game/Nex";
import { Icon } from "@/components/ui/Icon";
import { METERS, TIERS } from "@/lib/catalog";
import { meterStatus } from "@/lib/engine";
import type { NexEmotion } from "@/lib/nex";
import { brokenDown, finishedMeters, finishedVerdict, showcaseMission as mission } from "@/lib/showcase";
import { STATUS_CLASSES, TIER_CLASSES } from "@/lib/theme";
import { useHasMounted } from "@/lib/useHasMounted";

const STEP_GAP = 1.6; // seconds between steps
const TYPE_TIME = 0.9; // seconds to type one line

interface Step {
  title: string;
  line: string;
  nex: NexEmotion;
  /** Step colour: a bar, a soft tint and a ring, all from the theme. */
  color: { bar: string; soft: string; ring: string };
  visual: ReactNode;
}

const STEPS: Step[] = [
  {
    title: "Pick a mission",
    line: "A real team’s idea.",
    nex: "listen",
    color: { bar: "bg-accent", soft: "bg-accent/12", ring: "ring-accent/40" },
    visual: (
      <span className="rounded-full bg-accent/12 px-2 py-0.5 text-[0.7rem] font-semibold ring-1 ring-accent/40">RFP answers</span>
    ),
  },
  {
    title: "Break it down",
    line: "Split it into steps.",
    nex: "think",
    color: { bar: "bg-tier-automation", soft: "bg-tier-automation/12", ring: "ring-tier-automation/40" },
    visual: (
      <span className="flex gap-0.5">
        {mission.steps.map((s) => (
          <span key={s.id} className={clsx("h-3 w-3.5 rounded-[3px]", TIER_CLASSES[brokenDown.stepTiers[s.id]!].solid)} />
        ))}
      </span>
    ),
  },
  {
    title: "Climb the ladder",
    line: "Use the lowest rung that works.",
    nex: "idea",
    color: { bar: "bg-tier-ml", soft: "bg-tier-ml/12", ring: "ring-tier-ml/40" },
    visual: (
      <span className="flex items-end gap-0.5">
        {TIERS.map((t, i) => (
          <span key={t.id} className={clsx("w-2.5 rounded-t-[2px]", TIER_CLASSES[t.id].solid)} style={{ height: 5 + i * 3.5 }} />
        ))}
      </span>
    ),
  },
  {
    title: "Pull the levers",
    line: "Data, cost and people push back.",
    nex: "surprised",
    color: { bar: "bg-tier-agent", soft: "bg-tier-agent/12", ring: "ring-tier-agent/40" },
    visual: (
      <span className="flex gap-1 text-foreground/80">
        <Icon name="lock" size={14} />
        <Icon name="coins" size={14} />
        <Icon name="people" size={14} />
      </span>
    ),
  },
  {
    title: "Get the debrief",
    line: "A verdict you can share.",
    nex: "star",
    color: { bar: "bg-tier-none", soft: "bg-tier-none/12", ring: "ring-tier-none/40" },
    visual: (
      <span className="flex items-end gap-0.5">
        {METERS.map((m) => (
          <span
            key={m.id}
            className={clsx("w-1.5 rounded-t-[2px]", STATUS_CLASSES[meterStatus(m.id, finishedMeters[m.id])].solid)}
            style={{ height: 4 + finishedMeters[m.id] / 8 }}
          />
        ))}
      </span>
    ),
  },
];

/**
 * How a mission works, in five one-line steps that stream in one after another and stop on the last.
 * The streaming is CSS (see .stream-step / .stream-text), so every step is in the HTML from the start;
 * React only tracks which step has landed so Nex can react, and offers pause and replay.
 */
export function HowItWorks() {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  const [run, setRun] = useState(0);
  const [reached, setReached] = useState(0);
  const [paused, setPaused] = useState(false);
  // With motion off everything shows at once, so the walkthrough is already complete.
  const landed = mounted && reduce ? STEPS.length : reached;
  const done = landed >= STEPS.length;
  const nex: NexEmotion = done ? "star" : STEPS[Math.min(landed, STEPS.length - 1)].nex;

  return (
    <section
      aria-labelledby="how-title"
      className="card-shadow relative min-w-0 overflow-hidden rounded-3xl border border-white/40 bg-surface/85 p-5 backdrop-blur-md dark:border-border"
    >
      <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1.5" />

      <div className="flex items-center gap-3">
        <Nex emotion={nex} size={52} />
        <div className="min-w-0 flex-1">
          <h2 id="how-title" className="font-display text-xl font-semibold leading-tight">
            How it works
          </h2>
          <p className="text-sm text-muted">{done ? "That’s it. Pick a mission below." : "A mission in five moves."}</p>
        </div>
        {mounted && !reduce && (
          <button
            type="button"
            onClick={() => {
              if (done) {
                setRun((r) => r + 1);
                setReached(0);
                setPaused(false);
              } else setPaused((p) => !p);
            }}
            aria-label={done ? "Replay" : paused ? "Resume" : "Pause"}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-foreground/80 transition-colors hover:bg-accent/12 hover:text-foreground"
          >
            {done ? (
              <Icon name="redo" size={15} />
            ) : paused ? (
              <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M7 5l12 7-12 7z" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            )}
          </button>
        )}
      </div>

      <ol key={run} className={clsx("mt-4 grid gap-2", paused && "stream-paused")}>
        {STEPS.map((s, i) => {
          const isCurrent = !done && i === landed;
          return (
            <li
              key={s.title}
              className={clsx(
                "stream-step relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-xl py-2 pl-3 pr-3 ring-1 ring-inset transition-shadow",
                s.color.soft,
                s.color.ring,
                isCurrent && "shadow-md"
              )}
              style={{ "--d": `${i * STEP_GAP}s` } as CSSProperties}
            >
              <span aria-hidden="true" className={clsx("absolute inset-y-0 left-0 w-1", s.color.bar)} />
              <span className="grid size-7 place-items-center rounded-full bg-surface font-mono text-sm font-semibold shadow-sm">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight">{s.title}</span>
                <span
                  className="stream-text block truncate text-sm text-foreground/75"
                  style={{ "--t": `${TYPE_TIME}s`, "--n": s.line.length } as CSSProperties}
                  onAnimationEnd={(e) => {
                    if (e.animationName === "type-in") setReached((r) => Math.max(r, i + 1));
                  }}
                >
                  {s.line}
                </span>
              </span>
              <span aria-hidden="true">{s.visual}</span>
            </li>
          );
        })}
      </ol>

      <p className="sr-only" aria-live="polite">
        {done ? `Finished. ${finishedVerdict.headline} in the example mission.` : ""}
      </p>
    </section>
  );
}
