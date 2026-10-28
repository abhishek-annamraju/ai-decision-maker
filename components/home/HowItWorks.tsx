"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { clsx } from "clsx";
import { Nex } from "@/components/nex/Nex";
import { Icon } from "@/components/ui/Icon";
import { usd } from "@/lib/flow/cost";
import { ANSWER_LINES, IDEA, MONTHLY_TOTAL, SCENES, STACK_LINES, STEPS, TOTAL, frameAt, levelName, sceneStart } from "@/lib/howVideo";
import type { NexEmotion } from "@/lib/nex";
import { LEVEL_CLASSES } from "@/lib/theme";
import { useHasMounted } from "@/lib/useHasMounted";

const TICK = 50;
const NEX: NexEmotion[] = ["listen", "nerd", "wink", "idea", "star"];
const SCENE_COLORS = ["bg-accent", "bg-tier-automation", "bg-tier-ml", "bg-tier-llm", "bg-tier-none"];

/**
 * How it works, as a short video: one screen that types the idea, picks its sub-steps, answers a few
 * questions, lands a level on each step and then shows the tech stack and its cost, stopping on the
 * last frame. Autoplays once when it
 * scrolls into view (never under reduced motion), with play/pause/replay and a scrubber to jump.
 * The last frame doubles as the poster, so the server HTML and no-JS view show the finished result,
 * and screen readers get the same content as a list.
 */
export function HowItWorks() {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  const box = useRef<HTMLElement>(null);
  // Autoplay starts once the video is actually on screen (on phones it sits below the missions).
  const [seen, setSeen] = useState(false);
  const autoplay = mounted && !reduce && seen;
  const [clock, setClock] = useState<number | null>(null); // null: not touched by the viewer yet
  const [paused, setPaused] = useState(false);

  const elapsed = clock ?? (autoplay ? 0 : TOTAL);
  const running = !paused && elapsed < TOTAL && (clock !== null || autoplay);
  const f = frameAt(elapsed);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setClock((c) => Math.min(TOTAL, (c ?? 0) + TICK)), TICK);
    return () => clearInterval(id);
  }, [running]);

  const control = f.done
    ? { label: clock === null ? "Play" : "Replay", icon: clock === null ? null : ("redo" as const), act: () => (setClock(0), setPaused(false)) }
    : running
      ? { label: "Pause", icon: null, act: () => setPaused(true) }
      : { label: "Play", icon: null, act: () => (setClock(elapsed >= TOTAL ? 0 : elapsed), setPaused(false)) };

  return (
    <section
      ref={box}
      aria-labelledby="how-title"
      className="card-shadow relative min-w-0 overflow-hidden rounded-3xl border border-white/40 bg-surface/85 p-4 backdrop-blur-md sm:p-5 dark:border-border"
    >
      <span aria-hidden="true" className="ladder-strip absolute inset-x-0 top-0 h-1.5" />
      <h2 id="how-title" className="sr-only">
        How it works
      </h2>
      <ol className="sr-only">
        {SCENES.map((s) => (
          <li key={s.id}>{s.title}</li>
        ))}
        <li>
          Example: {IDEA}. {STACK_LINES.map((l) => `${l.step}: ${l.model}`).join("; ")}. About {usd(MONTHLY_TOTAL)} a month.
        </li>
      </ol>

      {/* The screen. Decorative for assistive tech: the list above carries the same content. */}
      <div aria-hidden="true" className="relative h-[19.5rem] overflow-hidden rounded-2xl border bg-background/70">
        <div className="flex items-center gap-1.5 border-b px-3 py-2">
          <span className="size-2.5 rounded-full bg-tier-agent/70" />
          <span className="size-2.5 rounded-full bg-tier-ml/70" />
          <span className="size-2.5 rounded-full bg-tier-none/70" />
          <span className="ml-2 min-w-0 flex-1 truncate text-xs font-semibold text-muted">
            Step {f.scene + 1} · {SCENES[f.scene].title}
          </span>
          <Nex emotion={NEX[f.scene]} size={30} className="-my-1.5" />
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3">
          <div
            className={clsx(
              "flex min-h-10 items-center gap-2 rounded-xl border bg-surface px-3 text-sm transition-shadow",
              f.scene === 0 && "ring-2 ring-accent"
            )}
          >
            <Icon name="idea" size={15} className="shrink-0 text-accent" />
            <span className="truncate">
              {IDEA.slice(0, f.ideaChars)}
              {f.scene === 0 && !f.done && <span className="ml-px inline-block h-4 w-0.5 translate-y-0.5 motion-safe:animate-pulse bg-foreground" />}
            </span>
            {f.ideaChars === 0 && <span className="text-muted">Describe your idea…</span>}
          </div>

          <ul className={clsx("grid grid-cols-[minmax(0,1fr)] gap-1 transition-opacity duration-300", (f.scene === 2 || f.scene === 4) && "opacity-40")}>
            {STEPS.map((s, i) => {
              const on = s.chosen || !f.picked;
              const level = s.chosen && STEPS.slice(0, i).filter((x) => x.chosen).length < f.levels ? s.level : null;
              return (
                <li
                  key={s.name}
                  className={clsx(
                    "flex items-center gap-2 rounded-lg border bg-surface px-2.5 py-1 text-[0.8rem] transition-all duration-300",
                    i < f.steps ? "translate-y-0" : "translate-y-1 opacity-0",
                    i < f.steps && !on && "opacity-45"
                  )}
                >
                  <span
                    className={clsx(
                      "grid size-3.5 shrink-0 place-items-center rounded-[4px] border transition-colors",
                      on ? "border-accent bg-accent text-accent-contrast" : "border-border"
                    )}
                  >
                    {on && <Icon name="check" size={9} strokeWidth={3.5} />}
                  </span>
                  <span className={clsx("min-w-0 flex-1 truncate", !on && "line-through")}>{s.name}</span>
                  <span
                    className={clsx(
                      "inline-flex shrink-0 items-center gap-1 text-[0.7rem] font-semibold transition-all duration-300",
                      level ? "scale-100 opacity-100" : "scale-75 opacity-0"
                    )}
                  >
                    <span className={clsx("h-2 w-3.5 rounded-full", LEVEL_CLASSES[s.level].solid)} />
                    {levelName(s.level)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Questions: answers land as chips. */}
        <div
          className={clsx(
            "absolute inset-x-3 bottom-3 rounded-xl border border-tier-ml/50 bg-surface p-3 shadow-lg transition-all duration-300",
            f.scene === 2 ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          )}
        >
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-tier-ml">A few questions</p>
          <ul className="flex flex-wrap gap-1.5">
            {ANSWER_LINES.map((line, i) => (
              <li
                key={line}
                className={clsx(
                  "rounded-full border bg-surface-2 px-2 py-0.5 text-[0.75rem] transition-all duration-300",
                  i < f.answers ? "scale-100 opacity-100" : "scale-90 opacity-0"
                )}
              >
                {line}
              </li>
            ))}
          </ul>
        </div>

        {/* Tech stack: a model per AI step, then the monthly cost counting up. */}
        <div
          className={clsx(
            "absolute inset-x-3 bottom-3 rounded-xl border border-tier-none/50 bg-surface p-3 shadow-lg transition-all duration-300",
            f.scene === 4 ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          )}
        >
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-success">
            <Icon name="chip" size={13} /> Tech stack
          </p>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-1 text-[0.8rem]">
            {STACK_LINES.map((l, i) => (
              <li
                key={l.step}
                className={clsx("flex justify-between gap-2 transition-opacity duration-300", i < f.stackLines ? "opacity-100" : "opacity-0")}
              >
                <span className="min-w-0 truncate">
                  {l.step} → <span className="font-semibold">{l.model}</span>
                </span>
                <span className="shrink-0 font-mono tabular-nums text-muted">{usd(l.monthly)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-baseline justify-between border-t pt-1.5 text-sm font-semibold">
            Running cost
            <span className="font-mono tabular-nums">{usd(f.total)} / month</span>
          </p>
        </div>
      </div>

      {/* Controls: play/pause/replay and a five-part scrubber. */}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={control.act}
          aria-label={control.label}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast transition hover:bg-accent/90"
        >
          {control.icon ? (
            <Icon name={control.icon} size={16} />
          ) : running ? (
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
        <ol className="grid flex-1 grid-cols-5 gap-1.5" aria-label="Jump to a step">
          {SCENES.map((s, i) => {
            const fill = i < f.scene || f.done ? 1 : i === f.scene ? f.local : 0;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    setClock(sceneStart(i));
                    setPaused(false);
                  }}
                  aria-label={`Step ${i + 1}: ${s.title}`}
                  aria-current={i === f.scene ? "step" : undefined}
                  className="group grid w-full gap-1 text-left"
                >
                  <span className="block h-1.5 overflow-hidden rounded-full bg-foreground/15">
                    <span className={clsx("block h-full rounded-full", SCENE_COLORS[i])} style={{ width: `${fill * 100}%` }} />
                  </span>
                  <span
                    className={clsx(
                      "truncate text-[0.7rem] font-semibold",
                      i === f.scene ? "text-foreground" : "text-muted group-hover:text-foreground"
                    )}
                  >
                    {i + 1}. {s.short}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
