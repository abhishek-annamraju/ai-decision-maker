import type { IconName } from "@/components/ui/Icon";

/**
 * The timeline behind the guided demo (/deltek-demo), played like the AI Context Database demos:
 * each step opens with a title card, then moments ("scenes") where a cursor clicks or points at the
 * real app while a subtitle streams. Durations follow the content: a caption lasts as long as it
 * takes to read.
 */
export type Action = "click" | "type" | "point" | "spotlight";

/**
 * One moment. `cue` finds what the cursor goes to: a CSS selector, optionally followed by "|text" to
 * pick the first match whose text contains it. `setup` cues are clicked silently when the moment
 * opens, to rebuild what earlier moments did (a card left open), so seeking lands in the same state.
 */
export interface Scene<Id extends string = string> {
  id: Id;
  cue?: string;
  action: Action;
  caption: string;
  setup?: string[];
  /** What a "type" moment types. */
  text?: string;
  ms: number;
}

/** Each step's title card: a badge, a headline and three chips. */
export interface PlayerStep {
  n: number;
  title: string;
  short: string;
  icon: IconName;
  badge: string;
  headline: string;
  does: string[];
}

export type Beat<S extends Scene = Scene> =
  | { kind: "title"; step: number; ms: number }
  | { kind: "scene"; step: number; scene: S; ms: number }
  | { kind: "end"; step: number; ms: number };

/** Narration streams word by word. */
export const WORD_MS = 300;
/** When the cursor arrives and acts, ms into a scene. */
export const ACT = 850;
/** How long a finished moment stays up. */
export const HOLD = 1100;
/** Title-card chips pop in this far apart. */
export const CHIP_MS = 220;
/** Typing speed for "type" moments. */
export const CHAR_MS = 38;

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;
export const streamMs = (s: string) => wordCount(s) * WORD_MS;

/** When each line of a card starts streaming, and how long the card stays up. */
export function plan(lines: string[], first = 300, gap = 180) {
  let t = first;
  const at = lines.map((l) => {
    const a = t;
    t += streamMs(l) + gap;
    return a;
  });
  return { at, ms: t + HOLD };
}

/** A title card: the badge and headline stream in, then the chips pop in one after another. */
export function titlePlan(s: PlayerStep) {
  const { at, ms } = plan([s.badge, s.headline]);
  const chips = at[1] + streamMs(s.headline) + 120;
  return { at, chips, ms: ms + s.does.length * CHIP_MS };
}

/** A moment long enough to read its caption, watch the cursor act (and type), and at least `min` ms. */
export function scene<Id extends string>(
  id: Id,
  action: Action,
  caption: string,
  cue?: string,
  extra: { setup?: string[]; text?: string; min?: number } = {}
): Scene<Id> {
  const typing = extra.text ? extra.text.length * CHAR_MS : 0;
  return {
    id,
    action,
    caption,
    cue,
    setup: extra.setup,
    text: extra.text,
    ms: Math.max(extra.min ?? 0, Math.max(ACT + 900 + typing, streamMs(caption)) + HOLD),
  };
}

/** The whole timeline: each step's title card and scenes, then the end card. */
export function beatsOf<S extends Scene>(steps: PlayerStep[], scenesOf: (step: number) => S[], endLine: string, endExtra = 1500): Beat<S>[] {
  const b: Beat<S>[] = [];
  for (const s of steps) {
    b.push({ kind: "title", step: s.n, ms: titlePlan(s).ms });
    for (const sc of scenesOf(s.n)) b.push({ kind: "scene", step: s.n, scene: sc, ms: sc.ms });
  }
  b.push({ kind: "end", step: steps.length, ms: plan([endLine]).ms + endExtra });
  return b;
}

/** Just the scenes, back to back: no title cards and no end card (for a timeline that is one continuous picture). */
export function scenesOf<S extends Scene>(steps: PlayerStep[], scenes: (step: number) => S[]): Beat<S>[] {
  return steps.flatMap((s) => scenes(s.n).map((sc) => ({ kind: "scene" as const, step: s.n, scene: sc, ms: sc.ms })));
}

/** Where each beat starts on the timeline, and the total. */
export function startsOf(beats: Beat[]): { starts: number[]; total: number } {
  const starts: number[] = [];
  let t = 0;
  for (const b of beats) {
    starts.push(t);
    t += b.ms;
  }
  return { starts, total: t };
}

/** The beat playing at `ms` on the timeline, and how far into it. */
export function locate(starts: number[], total: number, ms: number): { i: number; t: number } {
  const at = Math.max(0, Math.min(total - 1, ms));
  let i = 0;
  while (i < starts.length - 1 && starts[i + 1] <= at) i++;
  return { i, t: at - starts[i] };
}

/** Finds a scene's cue: "selector" or "selector|text" (the first visible match containing the text). */
export function findCue(root: ParentNode, cue: string): HTMLElement | null {
  const [sel, text] = cue.split("|");
  const all = [...root.querySelectorAll<HTMLElement>(sel)];
  const visible = all.filter((el) => el.getClientRects().length > 0);
  const pool = visible.length ? visible : all;
  return (text ? pool.find((el) => el.textContent?.includes(text)) : pool[0]) ?? null;
}
