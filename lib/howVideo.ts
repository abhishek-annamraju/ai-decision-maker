import { FIXTURE_IDEA, FIXTURE_QUESTIONS, FIXTURE_SPLIT, fixtureLevel, fixtureStack } from "@/lib/agents/fixture";
import { chosenOption, stackCost } from "@/lib/flow/cost";
import { factsFrom, volumeOf } from "@/lib/flow/questions";
import { LEVELS, usesModel, type Level } from "@/lib/levels";

/**
 * The "how it works" video on the home page: one screen that plays the five steps in order and stops
 * on the last. Its example is the same one the test fixture plays, and the cost is computed by the
 * same code as a real plan. This module only decides what is visible when, so the player stays a thin
 * view over a pure, testable timeline.
 */

export const IDEA = FIXTURE_IDEA;

export const SCENES = [
  { id: "idea", title: "Tell your idea", short: "Idea", duration: 2600 },
  { id: "steps", title: "Pick the sub-steps", short: "Steps", duration: 2800 },
  { id: "questions", title: "Answer a few questions", short: "Ask", duration: 3000 },
  { id: "plan", title: "See where AI fits", short: "Fit", duration: 3000 },
  { id: "stack", title: "Get the tech stack and cost", short: "Stack", duration: 3800 },
] as const;

export const TOTAL = SCENES.reduce((t, s) => t + s.duration, 0);

export const STEPS: { name: string; chosen: boolean; level: Level }[] = FIXTURE_SPLIT.steps.map((s) => ({
  name: s.name,
  chosen: s.core,
  level: fixtureLevel(s.name),
}));

/** The example keeps every one of Nex's picks. */
const FACTS = factsFrom(FIXTURE_QUESTIONS.questions, FIXTURE_QUESTIONS.questions.map((q) => q.suggested));
/** The answer cards the questions scene locks in, as "Topic: answer". */
export const ANSWER_LINES = FACTS.filter((f) => ["scale", "budget", "data", "hosting"].includes(f.lever)).map((f) => `${f.topic}: ${f.answer}`);

const chosen = STEPS.filter((s) => s.chosen);
const stack = fixtureStack(
  chosen.flatMap((s, index) => (usesModel(s.level) ? [{ index, level: s.level }] : [])),
  volumeOf(FACTS)?.amount ?? 30
);
/** One line per AI step: the step, the model and what it costs a month. */
const cost = stackCost(stack);
export const STACK_LINES = stack.items.map((it, i) => ({ step: chosen[it.index].name, model: chosenOption(it).model, monthly: cost.items[i] }));
export const MONTHLY_TOTAL = cost.total;

export const levelName = (l: Level) => LEVELS[l].name;

export function sceneStart(index: number): number {
  return SCENES.slice(0, index).reduce((t, s) => t + s.duration, 0);
}

export interface Frame {
  scene: number;
  /** Progress through the current scene, 0..1. */
  local: number;
  ideaChars: number;
  steps: number;
  /** Whether the unchosen sub-steps have been unticked yet. */
  picked: boolean;
  answers: number;
  levels: number;
  stackLines: number;
  /** The total counting up, in dollars. */
  total: number;
  done: boolean;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** What the screen shows at `ms` milliseconds. Each scene finishes its work at ~75%, then holds. */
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
  const ease = clamp01(local / 0.75);
  const at = (i: number, n: number) => (scene > i ? n : scene === i ? Math.ceil(ease * n) : 0);
  return {
    scene,
    local,
    ideaChars: scene > 0 ? IDEA.length : Math.round(ease * IDEA.length),
    steps: at(1, STEPS.length),
    picked: scene > 1 || (scene === 1 && ease >= 1),
    answers: at(2, ANSWER_LINES.length),
    levels: at(3, chosen.length),
    stackLines: at(4, STACK_LINES.length),
    total: scene > 4 ? MONTHLY_TOTAL : scene === 4 ? ease * MONTHLY_TOTAL : 0,
    done: t >= TOTAL,
  };
}
