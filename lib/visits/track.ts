/**
 * How long a page is looked at, and how far the demo is watched, with no login (ported from the AI
 * Context Database). Each page view gets a random id and each browser tab a random session id; while
 * the page stays open it sends a small "still here" signal, and a last one when it closes or moves on.
 * Shared by the browser (lib/visits/client.ts) and the server (lib/visits/store.ts): the timings, the
 * shapes, and ViewClock, which adds up the time a page is in view and the time on each demo step.
 */

/** A "still here" signal this often while the page is in view, */
export const PING_MS = 15_000;
/** and this often while it sits in a background tab. */
export const HIDDEN_PING_MS = 60_000;
/** A gap longer than this between two counts (a sleeping laptop, a frozen tab) is not counted. */
export const MAX_GAP_MS = 2 * PING_MS;
/** Someone is still on the page if the last signal is this fresh (seconds): in view, or in a background tab. */
export const HERE_S = 45;
export const BACKGROUND_S = 180;

/** The pages that are demo videos, and what to call them. */
export const DEMO_PAGES: Record<string, string> = { "/deltek-demo": "AI in project management", "/demo": "Customer support (universal)" };

/** What a demo player says about itself: the step on screen (null before Start), and whether it plays. */
export interface DemoReport {
  step: number | null;
  title: string;
  total: number;
  playing: boolean;
  done: boolean;
}
/** What one page view of a demo adds up to. Steps are in the order they were first reached. */
export interface DemoSummary {
  total: number;
  steps: { n: number; title: string; ms: number }[];
  /** In view after Start, playing or paused; and the playing part of it. */
  watchedMs: number;
  playingMs: number;
  furthest: number;
  current: number | null;
  /** Reached the end card. */
  done: boolean;
}
export type EndReason = "moved" | "closed";
/** One signal. `seq` grows with each one, so the server keeps the newest when they arrive out of order. */
export interface Ping {
  view: string;
  seq: number;
  activeMs: number;
  hidden: boolean;
  end?: EndReason;
  demo?: DemoSummary | null;
}
/** How a page view stands: still open, how it ended, or gone quiet. */
export type ViewStatus = "here" | "background" | "moved" | "closed" | "lost";

type DemoState = {
  total: number;
  steps: Map<number, { title: string; ms: number }>;
  watchedMs: number;
  playingMs: number;
  furthest: number;
  current: number | null;
  done: boolean;
};

/** Adds up time in view for one page view, and time on each demo step. `now` is a monotonic clock in ms. */
export class ViewClock {
  activeMs = 0;
  private last: number;
  private report: DemoReport | null = null;
  private demo: DemoState | null = null;

  constructor(
    now: number,
    public visible: boolean
  ) {
    this.last = now;
  }

  /** Counts the time since the last call, if the page was in view. */
  tick(now: number) {
    const dt = Math.max(0, Math.min(MAX_GAP_MS, now - this.last));
    this.last = now;
    if (!this.visible) return;
    this.activeMs += dt;
    const d = this.demo;
    const r = this.report;
    if (d && r && r.step !== null) {
      d.watchedMs += dt;
      if (r.playing) d.playingMs += dt;
      d.steps.get(r.step)!.ms += dt;
    }
  }

  setVisible(visible: boolean, now: number) {
    this.tick(now);
    this.visible = visible;
  }

  /** A demo player moved on, started, paused or left (null). */
  setDemo(r: DemoReport | null, now: number) {
    this.tick(now);
    this.report = r;
    if (!r) return;
    const d = (this.demo ??= { total: r.total, steps: new Map(), watchedMs: 0, playingMs: 0, furthest: 0, current: null, done: false });
    d.total = r.total;
    d.current = r.step;
    d.done ||= r.done;
    if (r.step !== null) {
      if (!d.steps.has(r.step)) d.steps.set(r.step, { title: r.title, ms: 0 });
      d.furthest = Math.max(d.furthest, r.step);
    }
  }

  snapshot(): { activeMs: number; demo: DemoSummary | null } {
    const d = this.demo;
    return {
      activeMs: Math.round(this.activeMs),
      demo: d && {
        total: d.total,
        steps: [...d.steps].map(([n, s]) => ({ n, title: s.title, ms: Math.round(s.ms) })),
        watchedMs: Math.round(d.watchedMs),
        playingMs: Math.round(d.playingMs),
        furthest: d.furthest,
        current: this.report ? d.current : null,
        done: d.done,
      },
    };
  }
}
