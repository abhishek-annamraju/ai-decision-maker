import { TIERS, TIER_INDEX } from "@/lib/catalog";
import { noModelSteps } from "@/lib/engine";
import { brokenDown, finishedCost, finishedVerdict, showcaseMission as mission } from "@/lib/showcase";
import type { TierId } from "@/lib/types";

/**
 * The "how it works" video on the home page: one screen that plays four scenes in order and stops on
 * the last. Everything shown comes from the RFP mission's example run; this module only decides what
 * is visible at a given moment, so the player stays a thin view over a pure, testable timeline.
 */

export const IDEA = "Answer RFP and security questionnaires faster";

export const SCENES = [
  { id: "idea", title: "Tell your idea", short: "Idea", duration: 3000 },
  { id: "split", title: "Split it into sub-features", short: "Split", duration: 3200 },
  { id: "plan", title: "Plan the level for each", short: "Plan", duration: 3400 },
  { id: "ai", title: "Let AI tell what works best", short: "AI picks", duration: 4400 },
] as const;

export const TOTAL = SCENES.reduce((t, s) => t + s.duration, 0);

export const SUB_FEATURES: { name: string; tier: TierId }[] = mission.steps.map((s) => ({
  name: s.name,
  tier: brokenDown.stepTiers[s.id]!,
}));

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const llmStep = mission.steps.find((s) => brokenDown.stepTiers[s.id] === "llm")!;

/** The recommendation the last scene writes out, word by word. */
export const RECOMMENDATION =
  `${noModelSteps(mission, brokenDown)} of ${mission.steps.length} sub-features need no AI model. ` +
  `Use an LLM only to “${llmStep.name.toLowerCase()}”; keep the review human. ` +
  `About ${usd(finishedCost.total)} a month. ${finishedVerdict.headline}.`;

const WORDS = RECOMMENDATION.split(" ");

export function sceneStart(index: number): number {
  return SCENES.slice(0, index).reduce((t, s) => t + s.duration, 0);
}

export interface Frame {
  scene: number;
  /** Progress through the current scene, 0..1. */
  local: number;
  /** Progress through the whole video, 0..1. */
  overall: number;
  ideaChars: number;
  features: number;
  levels: number;
  words: number;
  /** The recommendation text visible so far. */
  text: string;
  done: boolean;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** What the screen shows at `ms` milliseconds. Each scene finishes its work at ~80%, then holds. */
export function frameAt(ms: number): Frame {
  const t = Math.min(Math.max(ms, 0), TOTAL);
  let scene = SCENES.length - 1;
  for (let i = 0; i < SCENES.length; i++) {
    if (t < sceneStart(i) + SCENES[i].duration) {
      scene = i;
      break;
    }
  }
  const local = clamp01((t - sceneStart(scene)) / SCENES[scene].duration);
  const ease = clamp01(local / 0.8);
  const n = SUB_FEATURES.length;
  const words = scene < 3 ? 0 : Math.round(ease * WORDS.length);
  return {
    scene,
    local,
    overall: t / TOTAL,
    ideaChars: scene > 0 ? IDEA.length : Math.round(ease * IDEA.length),
    features: scene > 1 ? n : scene === 1 ? Math.ceil(ease * n) : 0,
    levels: scene > 2 ? n : scene === 2 ? Math.ceil(ease * n) : 0,
    words,
    text: WORDS.slice(0, words).join(" "),
    done: t >= TOTAL,
  };
}

export const tierShort = (t: TierId) => TIERS[TIER_INDEX[t]].short;
