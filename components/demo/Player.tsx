"use client";

import Link from "next/link";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { clsx } from "clsx";
import { useReducedMotion } from "framer-motion";
import { Clock, Stream, reveal, useNow } from "@/components/demo/clock";
import { Icon, type IconName } from "@/components/ui/Icon";
import { reportDemo } from "@/lib/visits/client";
import { ACT, CHIP_MS, findCue, locate, plan, startsOf, titlePlan, type Action, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";

const SPEEDS = [1, 1.5, 2];
const TICK = 50;
const EASE = "cubic-bezier(.3,.7,.2,1)";
const VERB: Record<Action, [IconName, string]> = { click: ["arrow", "Click"], type: ["edit", "Type"], point: ["search", "Look"], spotlight: ["star", "Notice"] };
const fmt = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Title cards, one colour pair per step, from the ladder's colours. */
const CARD_BG = [
  "linear-gradient(135deg, var(--accent), var(--tier-llm))",
  "linear-gradient(135deg, var(--accent), var(--tier-automation))",
  "linear-gradient(135deg, var(--tier-automation), var(--accent-2))",
  "linear-gradient(135deg, var(--accent-2), var(--tier-none))",
  "linear-gradient(135deg, var(--tier-llm), var(--tier-ml))",
  "linear-gradient(135deg, var(--tier-ml), var(--tier-agent))",
  "linear-gradient(135deg, var(--tier-llm), var(--accent))",
];

/** What a screen can ask the player to do. */
export interface Controls {
  playScene: (id: string) => void;
  pause: () => void;
  playing: boolean;
}

export interface PlayerProps<S extends Scene> {
  title: ReactNode;
  /** One line under the header, and the end card's headline. */
  tagline: string;
  steps: PlayerStep[];
  beats: Beat<S>[];
  /** The step at the heart of the demo; it is highlighted in the step list. */
  keyStep: number;
  cover: { icon: IconName; title: string; text: string };
  endNote: string;
  endActions?: ReactNode;
  /** The live screen for a moment. It is remounted for every moment, so it starts from the script's state. */
  renderScreen: (scene: S, step: number, ctl: Controls) => ReactNode;
  /** Keep the captions at the bottom even when the moment's target is low (for screens whose top must stay visible). */
  captionsBelow?: boolean;
  /** Just the screen and the controls: no step list and no cover; it plays as soon as the page opens. */
  bare?: boolean;
  /** Extra buttons in the header, beside "Try it on your idea" (shown on phones too). */
  actions?: ReactNode;
  /** The speed it starts at (1 = as scripted). */
  speed?: number;
  /** For screen recording: no playback controls and no header buttons (Space still plays and pauses). */
  recording?: boolean;
}

/**
 * The guided demo, played like a video: each step opens with a title card, then the real app's
 * screens, where a cursor clicks or points while a subtitle streams. One clock drives everything, so
 * pausing freezes it all and seeking lands mid-moment. The screens are live: pause anywhere and use
 * them. Space plays and pauses, the arrow keys step through moments, and #step-N links open a step.
 */
export function Player<S extends Scene>(p: PlayerProps<S>) {
  const all = p.beats;
  const last = all.length - 1;
  const { starts, total } = useMemo(() => startsOf(all), [all]);
  const firstOf = (step: number) => all.findIndex((b) => b.step === step);

  const [pos, setPos] = useState({ i: 0, t: 0 });
  const { i, t } = pos;
  const [playing, setPlaying] = useState(!!p.bare);
  const [started, setStarted] = useState(!!p.bare);
  const [speed, setSpeed] = useState(p.speed ?? 1);
  const reduced = !!useReducedMotion();
  const beat = all[Math.min(i, last)];
  const now = starts[Math.min(i, last)] + t;
  // The clock stops at the end of the last moment.
  const ended = i === last && t >= beat.ms;
  const running = playing && !ended;

  const go = (n: number) => {
    setPos({ i: Math.max(0, Math.min(last, n)), t: 0 });
    setStarted(true);
  };
  const playFrom = (n: number) => {
    go(n);
    setPlaying(true);
  };
  const seek = (ms: number) => {
    setPos(locate(starts, total, ms));
    setStarted(true);
  };
  const play = () => {
    if (ended) setPos({ i: 0, t: 0 });
    setStarted(true);
    setPlaying(true);
  };
  const toggle = () => (running ? setPlaying(false) : play());
  // With no end card, the play button itself offers the replay.
  const replay = !!p.bare && ended && !running;
  const ctl: Controls = {
    playScene: (id) => playFrom(all.findIndex((b) => b.kind === "scene" && b.scene.id === id)),
    pause: () => setPlaying(false),
    playing: running,
  };

  // The clock: while playing, time moves on and carries into the next moment; it stops at the end.
  useEffect(() => {
    if (!running) return;
    let prev = performance.now();
    const iv = setInterval(() => {
      const nowMs = performance.now();
      const dt = (nowMs - prev) * speed;
      prev = nowMs;
      setPos((q) => {
        let { i: k, t: x } = q;
        x += dt;
        while (k < last && x >= all[k].ms) {
          x -= all[k].ms;
          k++;
        }
        return { i: k, t: Math.min(x, all[k].ms) };
      });
    }, TICK);
    return () => clearInterval(iv);
  }, [running, speed, all, last]);

  // #step-N opens that step; the address follows the step while it plays.
  useEffect(() => {
    if (p.bare) return;
    const open = () => {
      const n = Number(location.hash.match(/^#step-(\d)$/)?.[1]);
      if (n >= 1 && n <= p.steps.length) playFrom(firstOf(n));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Tell the visit beacon where the viewer is, so /admin can show the steps watched and for how long.
  useEffect(() => {
    const s = p.steps[beat.step - 1];
    reportDemo({ step: started ? beat.step : null, title: started && s ? `Step ${s.n} · ${s.title}` : "", total: p.steps.length, playing: started && running, done: started && (beat.kind === "end" || ended) });
  }, [started, running, ended, beat.step, beat.kind, p.steps]);
  useEffect(() => () => reportDemo(null), []);

  useEffect(() => {
    if (!started || p.bare) return;
    const h = `#step-${beat.step}`;
    if (location.hash !== h) history.replaceState(null, "", h);
  }, [beat.step, started, p.bare]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [role=dialog]")) return;
      if (e.key === " " && !el.closest("button, a, summary, label, [role=slider]")) {
        e.preventDefault();
        toggle();
      }
      if (el.closest("[role=radiogroup], fieldset")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(i + 1);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(t > 1500 ? i : i - 1);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });

  return (
    <Clock.Provider value={{ t, reduced }}>
      <div className="mx-auto flex h-[calc(100dvh-4.5rem)] min-h-[36rem] w-full max-w-7xl flex-col overflow-hidden">
        <header className="flex shrink-0 flex-col gap-1 pb-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <h1 className="min-w-0 flex-1 truncate font-display text-base font-semibold sm:text-lg">{p.title}</h1>
            {!p.recording && p.actions}
            {!p.recording && (
              <Link
                href="/"
                prefetch={false}
                className="hidden min-h-9 shrink-0 items-center rounded-full border bg-surface px-4 text-sm font-semibold transition hover:border-accent sm:inline-flex"
              >
                Try it on your idea
              </Link>
            )}
          </div>
          <p className="text-balance font-display text-[15px] font-semibold leading-snug text-accent sm:text-lg">{p.tagline}</p>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-2 lg:flex-row lg:gap-3">
          <div className="card-shadow flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-surface">
            <Stage
              beat={beat}
              beatIndex={i}
              started={started}
              reduced={reduced}
              captionsBelow={!!p.captionsBelow}
              steps={p.steps}
              screen={beat.kind === "scene" ? p.renderScreen(beat.scene as S, beat.step, ctl) : null}
              cover={<Cover {...p.cover} steps={p.steps.length} onStart={() => playFrom(0)} total={total} />}
              end={
                <EndCard tagline={p.tagline} note={p.endNote} onReplay={() => playFrom(0)}>
                  {p.endActions}
                </EndCard>
              }
            />
            <div className={clsx("flex shrink-0 flex-wrap items-center gap-1.5 border-t px-3 py-1.5 sm:flex-nowrap sm:gap-2", p.recording && "hidden")} role="group" aria-label="Playback">
              <button
                type="button"
                onClick={() => go(t > 1500 ? i : i - 1)}
                aria-label="Previous moment"
                title="Previous (←)"
                className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-surface-2"
              >
                <PlayIcon name="prev" />
              </button>
              <button
                type="button"
                onClick={toggle}
                aria-label={running ? "Pause" : replay ? "Replay" : "Play"}
                title={running ? "Pause (Space)" : replay ? "Replay (Space)" : "Play (Space)"}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-contrast shadow-sm hover:bg-accent/90"
              >
                {replay ? <Icon name="redo" size={16} /> : <PlayIcon name={running ? "pause" : "play"} />}
              </button>
              <button
                type="button"
                onClick={() => go(i + 1)}
                aria-label="Next moment"
                title="Next (→)"
                className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-surface-2"
              >
                <PlayIcon name="next" />
              </button>
              <Seek now={now} total={total} marks={p.steps.map((s) => starts[firstOf(s.n)])} onSeek={seek} />
              <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-muted sm:ml-0">
                {fmt(now)} / {fmt(total)}
              </span>
              <button
                type="button"
                onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
                aria-label={`Speed ${speed}×, change`}
                className="min-h-9 shrink-0 rounded-lg px-2 text-sm font-semibold hover:bg-surface-2"
              >
                {speed}×
              </button>
            </div>
          </div>

          {/* Steps: a column beside the stage on wide screens, a row of icons under it on phones. */}
          {!p.bare && (
            <nav aria-label="Steps" className="shrink-0 lg:w-52">
              <ol className="flex justify-between gap-1 lg:flex-col lg:justify-start lg:gap-1.5">
                {p.steps.map((s) => {
                  const on = started && beat.step === s.n && beat.kind !== "end";
                  const key = s.n === p.keyStep;
                  return (
                    <li key={s.n}>
                      <button
                        type="button"
                        onClick={() => playFrom(firstOf(s.n))}
                        aria-current={on ? "step" : undefined}
                        title={`Step ${s.n} · ${s.title}`}
                        className={clsx(
                          "flex items-center gap-2 rounded-xl border p-1.5 text-left text-sm transition-colors lg:w-full lg:px-2.5 lg:py-1.5",
                          on ? "border-accent bg-accent text-accent-contrast shadow-sm" : key ? "border-accent/40 bg-accent-soft hover:border-accent" : "bg-surface hover:border-accent/40"
                      )}
                    >
                      <span className="sr-only">
                        Step {s.n} · {s.title}
                      </span>
                      <span aria-hidden="true" className="grid size-7 place-items-center">
                        <Icon name={s.icon} size={17} />
                      </span>
                      <span aria-hidden="true" className="hidden min-w-0 lg:block">
                        <span className={clsx("block text-[10px] font-semibold uppercase tracking-wide", on ? "text-accent-contrast/80" : "text-muted")}>
                          Step {s.n}
                          {key && " · key"}
                        </span>
                        <span className="block truncate text-[13px] font-medium leading-tight">{s.short}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          )}
        </div>
      </div>
    </Clock.Provider>
  );
}

// ------------------------------------------------------------------ the stage
function Stage(p: {
  beat: Beat;
  beatIndex: number;
  started: boolean;
  reduced: boolean;
  captionsBelow: boolean;
  steps: PlayerStep[];
  screen: ReactNode;
  cover: ReactNode;
  end: ReactNode;
}) {
  const { beat } = p;
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const scene = beat.kind === "scene" ? beat.scene : null;
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
      {scene && (
        // No scrollbar: the stage scrolls itself to each moment, like a video (a wheel or swipe still works when paused).
        <div ref={scroller} className="absolute inset-0 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* overflow-clip: the cursor and highlight boxes never make the stage itself scroll. */}
          <div ref={content} className="relative min-h-full overflow-clip p-3 pb-24 sm:p-4 sm:pb-24">
            <Setup key={p.beatIndex} scene={scene} content={content}>
              {p.screen}
            </Setup>
            <Overlay scene={scene} beatIndex={p.beatIndex} content={content} scroller={scroller} reduced={p.reduced} captionsBelow={p.captionsBelow} />
          </div>
        </div>
      )}
      {beat.kind === "title" && <TitleCard key={`t${p.beatIndex}`} step={p.steps[beat.step - 1]} of={p.steps.length} />}
      {beat.kind === "end" && p.end}
      {!p.started && p.cover}
    </div>
  );
}

/** Rebuilds what earlier moments did (a card left open) by clicking the moment's setup cues, quietly. */
function Setup({ scene, content, children }: { scene: Scene; content: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  useEffect(() => {
    const cues = scene.setup ?? [];
    let k = 0;
    let tries = 0;
    // Each setup click can change the screen, so the next cue is looked for after it renders.
    const iv = setInterval(() => {
      if (k >= cues.length || tries > 40) return clearInterval(iv);
      const el = content.current && findCue(content.current, cues[k]);
      tries++;
      if (el) {
        el.click();
        k++;
      }
    }, 30);
    return () => clearInterval(iv);
  }, [scene, content]);
  return <>{children}</>;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  low: boolean;
}

/**
 * What to keep in view after a click: a card that opens (aria-expanded) is followed as a whole, a
 * button that picks what a section shows (aria-pressed) brings its section when it fits, anything else
 * stays itself.
 */
function regionOf(el: HTMLElement, scroller: HTMLElement): HTMLElement {
  if (el.hasAttribute("aria-expanded")) return el.closest<HTMLElement>("li, article") ?? el;
  // A section that doesn't fit (on a phone, say) would push the button out of view: keep the button.
  const section = el.hasAttribute("aria-pressed") ? el.closest<HTMLElement>("section") : null;
  return section && section.offsetHeight < scroller.clientHeight * 0.8 ? section : el;
}

/**
 * Scrolls the stage so `el` sits in its middle; something taller than most of the stage is lined up
 * near the top instead, so its start is never cut off. The stage scrolls itself, never the page.
 */
function centre(scroller: HTMLElement, el: HTMLElement, reduced: boolean) {
  const v = scroller.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const offset = r.top - v.top + scroller.scrollTop;
  const top = r.height < v.height * 0.8 ? offset - (v.height - r.height) / 2 : offset - v.height * 0.1;
  scroller.scrollTo({ top: Math.max(0, top), behavior: reduced ? "auto" : "smooth" });
}

const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1 && a.low === b.low);

/** Where the moment's target sits inside the stage content, measured live as the screen changes. */
function useCue(content: RefObject<HTMLDivElement | null>, scroller: RefObject<HTMLDivElement | null>, cue: string | undefined, beatIndex: number, tick: number, reduced: boolean) {
  const [box, setBox] = useState<Box | null>(null);
  const [size, setSize] = useState(0);
  useEffect(() => {
    const on = () => setSize((n) => n + 1);
    const s = scroller.current;
    window.addEventListener("resize", on);
    s?.addEventListener("scroll", on, { capture: true, passive: true });
    // Measure again once the stage has mounted: on a moment's first render its scroller isn't attached yet.
    const f = requestAnimationFrame(on);
    return () => {
      cancelAnimationFrame(f);
      window.removeEventListener("resize", on);
      s?.removeEventListener("scroll", on, { capture: true });
    };
  }, [scroller]);
  useLayoutEffect(() => {
    const c = content.current;
    const s = scroller.current;
    const el = cue && c ? findCue(c, cue) : null;
    let next: Box | null = null;
    if (el && c && s) {
      const r = el.getBoundingClientRect();
      const b = c.getBoundingClientRect();
      const v = s.getBoundingClientRect();
      next = { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, low: r.top + r.height / 2 - v.top > v.height * 0.55 };
    }
    // Measuring the laid-out screen is what this effect is for; the box only changes when the target moves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBox((o) => (same(o, next) ? o : next));
  }, [content, scroller, cue, beatIndex, tick, size]);
  // Bring the target to the middle of the stage as the moment starts, and again once setup clicks have moved it.
  useEffect(() => {
    const bring = () => {
      const el = cue && content.current ? findCue(content.current, cue) : null;
      if (el && scroller.current) centre(scroller.current, el, reduced);
    };
    bring();
    const timers = [350, 800].map((ms) => setTimeout(bring, ms));
    return () => timers.forEach(clearTimeout);
  }, [content, scroller, cue, beatIndex, reduced]);
  return box;
}

function Overlay({
  scene,
  beatIndex,
  content,
  scroller,
  reduced,
  captionsBelow,
}: {
  scene: Scene;
  beatIndex: number;
  content: RefObject<HTMLDivElement | null>;
  scroller: RefObject<HTMLDivElement | null>;
  reduced: boolean;
  captionsBelow: boolean;
}) {
  const { t } = useContext(Clock);
  const box = useCue(content, scroller, scene.cue, beatIndex, Math.floor(t / 250), reduced);
  const acted = reduced || t >= ACT;

  // A click moment really clicks the live screen when the cursor lands, once per visit: leaving the
  // moment (its screen is remounted on return) lets the click happen again.
  const clicked = useRef(-1);
  useEffect(
    () => () => {
      clicked.current = -1;
    },
    [beatIndex]
  );
  useEffect(() => {
    if (!acted || scene.action !== "click" || !scene.cue || clicked.current === beatIndex) return;
    let tries = 0;
    const iv = setInterval(() => {
      const el = content.current && findCue(content.current, scene.cue!);
      if (el || ++tries > 20) {
        clearInterval(iv);
        if (el) {
          clicked.current = beatIndex;
          el.click();
          // Follow what the click opened or changed once it has laid out, so it lands mid-stage.
          follow.push(...[150, 600].map((ms) => setTimeout(() => scroller.current && el.isConnected && centre(scroller.current, regionOf(el, scroller.current), reduced), ms)));
        }
      }
    }, 50);
    const follow: ReturnType<typeof setTimeout>[] = [];
    return () => {
      clearInterval(iv);
      follow.forEach(clearTimeout);
    };
  }, [acted, scene, beatIndex, content, scroller, reduced]);

  const tip = box ? { x: scene.action === "type" ? box.x + Math.min(box.w * 0.1, 24) : box.x + box.w / 2, y: box.y + box.h / 2 } : null;
  const pad = 6;
  return (
    <>
      {box && scene.action === "spotlight" && acted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute z-20 rounded-2xl motion-safe:animate-[demo-breathe_1.6s_ease-in-out_infinite]"
          style={{
            left: box.x - pad,
            top: box.y - pad,
            width: box.w + 2 * pad,
            height: box.h + 2 * pad,
            boxShadow: "0 0 0 3px var(--accent), 0 0 0 9999px rgba(23, 26, 53, 0.38)",
            transition: reduced ? "none" : `all 600ms ${EASE}`,
          }}
        />
      )}
      {box && (scene.action === "click" || scene.action === "point") && (
        <span
          aria-hidden="true"
          className={clsx("pointer-events-none absolute z-20 rounded-xl border-2 border-accent", scene.action === "point" && "border-dashed", acted ? "opacity-100" : "opacity-0")}
          style={{ left: box.x - 4, top: box.y - 4, width: box.w + 8, height: box.h + 8, transition: reduced ? "none" : `all 700ms ${EASE}, opacity 250ms` }}
        />
      )}
      {tip && scene.action !== "spotlight" && (
        <>
          {scene.action === "click" && acted && !reduced && (
            <span
              key={beatIndex}
              aria-hidden="true"
              className="pointer-events-none absolute z-30 size-12 rounded-full border-4 border-accent motion-safe:animate-[demo-ripple_650ms_ease-out_both]"
              style={{ left: tip.x, top: tip.y, transform: "translate(-50%, -50%)" }}
            />
          )}
          <Cursor x={tip.x} y={tip.y} reduced={reduced} pressed={scene.action === "click" && acted && t < ACT + 250} />
        </>
      )}
      {scene.caption && <Subtitle key={beatIndex} scene={scene} top={!!box?.low && !captionsBelow} scroller={scroller} />}
      {/* For the browser test: whether this moment's target is on screen. */}
      <span hidden data-demo-cue={scene.cue ? (box ? "found" : "missing") : "none"} data-demo-scene={scene.id} data-demo-ms={scene.ms} />
    </>
  );
}

function Cursor({ x, y, reduced, pressed }: { x: number; y: number; reduced: boolean; pressed: boolean }) {
  // It glides from wherever it was, so moves read like a hand on a mouse.
  const [q, setQ] = useState(reduced ? { x, y } : { x: x + 80, y: y + 120 });
  useEffect(() => {
    const f = requestAnimationFrame(() => setQ({ x, y }));
    return () => cancelAnimationFrame(f);
  }, [x, y]);
  return (
    <svg
      aria-hidden="true"
      width="26"
      height="26"
      viewBox="0 0 24 24"
      className="pointer-events-none absolute z-30 drop-shadow-md"
      style={{ left: q.x, top: q.y, transform: pressed ? "scale(0.85)" : "none", transition: reduced ? "none" : `left 800ms ${EASE}, top 800ms ${EASE}, transform 150ms` }}
    >
      <path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="#fff" stroke="#171A35" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** The narration, on the screen itself: at the bottom, or at the top when the action is low down. */
function Subtitle({ scene, top, scroller }: { scene: Scene; top: boolean; scroller: RefObject<HTMLDivElement | null> }) {
  const [view, setView] = useState({ off: 0, h: 0 });
  useEffect(() => {
    const s = scroller.current;
    if (!s) return;
    const on = () => setView({ off: s.scrollTop, h: s.clientHeight });
    on();
    s.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      s.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [scroller]);
  const [icon, verb] = VERB[scene.action];
  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-40 flex justify-center px-3"
      style={top || !view.h ? { top: view.off + 10 } : { top: view.off + view.h - 12, transform: "translateY(-100%)" }}
      aria-live="polite"
    >
      <p className="flex max-w-[min(94%,44rem)] items-center gap-2 rounded-2xl bg-[#171a35]/88 px-3 py-2 text-[15px] font-medium leading-snug text-white shadow-lg backdrop-blur motion-safe:animate-[rise-in_0.35s_ease-out] sm:text-lg">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">
          <Icon name={icon} size={11} /> {verb}
        </span>
        <span className="min-w-0">
          <Stream text={scene.caption} />
        </span>
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ cards
function TitleCard({ step: s, of }: { step: PlayerStep; of: number }) {
  const { at, chips } = titlePlan(s);
  const now = useNow();
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-hidden px-6 text-center text-white motion-safe:animate-[demo-fade_450ms_ease-out_both]"
      style={{ backgroundImage: CARD_BG[(s.n - 1) % CARD_BG.length] }}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-white/85">
        Step {s.n} of {of}
      </p>
      <div
        aria-hidden="true"
        className="grid size-16 place-items-center rounded-full bg-white text-accent shadow-lg ring-8 ring-white/25 motion-safe:animate-[demo-pop_560ms_cubic-bezier(.2,.9,.3,1.3)_both] sm:size-20"
      >
        <Icon name={s.icon} size={34} />
      </div>
      <p className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-widest" style={reveal(now, at[0])}>
        <Stream text={s.badge} at={at[0]} />
      </p>
      <h2 className="max-w-3xl text-balance font-display text-2xl font-semibold leading-tight sm:text-4xl">
        <Stream text={s.headline} at={at[1]} />
      </h2>
      <ul className="flex flex-wrap justify-center gap-2" aria-label="What happens in this step">
        {s.does.map((d, k) => (
          <li key={d} className="rounded-full bg-white/20 px-3 py-1.5 text-sm font-semibold backdrop-blur sm:text-base" style={reveal(now, chips + k * CHIP_MS)}>
            {d}
          </li>
        ))}
      </ul>
      <p className="text-sm font-semibold text-white/85">{s.title}</p>
    </div>
  );
}

function EndCard({ tagline, note, onReplay, children }: { tagline: string; note: string; onReplay: () => void; children?: ReactNode }) {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center text-white motion-safe:animate-[demo-fade_450ms_ease-out_both]"
      style={{ backgroundImage: CARD_BG[0] }}
    >
      <div aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-white text-accent shadow-lg ring-8 ring-white/25 sm:size-20">
        <Icon name="check" size={34} strokeWidth={2.4} />
      </div>
      <h2 className="max-w-3xl text-balance font-display text-2xl font-semibold leading-tight sm:text-4xl">
        <Stream text={tagline} at={plan([tagline]).at[0]} />
      </h2>
      <div className="flex flex-wrap justify-center gap-2">
        {children}
        <button type="button" onClick={onReplay} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/20 px-5 text-sm font-semibold text-white hover:bg-white/30">
          <Icon name="redo" size={14} /> Replay
        </button>
      </div>
      <p className="max-w-xl text-xs text-white/85">{note}</p>
    </div>
  );
}

function Cover({
  icon,
  title,
  text,
  steps,
  onStart,
  total,
}: {
  icon: IconName;
  title: string;
  text: string;
  steps: number;
  onStart: () => void;
  total: number;
}) {
  return (
    <div className="absolute inset-0 z-50 grid place-items-center overflow-y-auto bg-[#171a35]/40 p-3">
      <div className="w-full max-w-md rounded-3xl bg-surface p-5 text-center shadow-lg sm:p-6">
        <div aria-hidden="true" className="mx-auto mb-2 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent">
          <Icon name={icon} size={28} />
        </div>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-semibold text-accent-contrast shadow-sm hover:bg-accent/90"
          >
            <PlayIcon name="play" /> Start the demo
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">
          About {Math.max(1, Math.round(total / 60_000))} minutes · {steps} steps · fictional firm and data · no sign-in
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ controls
function Seek({ now, total, marks, onSeek }: { now: number; total: number; marks: number[]; onSeek: (ms: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const to = (x: number) => {
    const r = ref.current!.getBoundingClientRect();
    onSeek(((x - r.left) / r.width) * total);
  };
  const pc = (now / total) * 100;
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(total / 1000)}
      aria-valuenow={Math.round(now / 1000)}
      aria-valuetext={`${fmt(now)} of ${fmt(total)}`}
      onPointerDown={(e) => {
        drag.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        to(e.clientX);
      }}
      onPointerMove={(e) => {
        if (drag.current) to(e.clientX);
      }}
      onPointerUp={() => {
        drag.current = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Home") onSeek(0);
        if (e.key === "End") onSeek(total - 1);
        if (e.key === "ArrowRight") {
          e.preventDefault();
          onSeek(now + 5000);
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          onSeek(now - 5000);
        }
      }}
      className="group relative order-last flex h-6 w-full cursor-pointer touch-none items-center sm:order-none sm:mx-1 sm:w-auto sm:flex-1"
    >
      <span aria-hidden="true" className="relative h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${pc}%` }} />
        {marks.slice(1).map((m) => (
          <span key={m} className="absolute inset-y-0 w-0.5 bg-surface" style={{ left: `${(m / total) * 100}%` }} />
        ))}
      </span>
      <span
        aria-hidden="true"
        className="absolute size-4 -translate-x-1/2 rounded-full border-2 border-surface bg-accent shadow transition-transform group-hover:scale-110"
        style={{ left: `${pc}%` }}
      />
    </div>
  );
}

function PlayIcon({ name }: { name: "play" | "pause" | "prev" | "next" }) {
  const d = { play: "M7 4.5v15l12-7.5z", pause: "M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z", prev: "M6 5h2.5v14H6zM20 5v14L9.5 12z", next: "M15.5 5H18v14h-2.5zM4 5v14l10.5-7z" }[name];
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <path d={d} />
    </svg>
  );
}
