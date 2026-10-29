"use client";

import { create } from "zustand";
import type { StepIcon } from "@/components/ui/Icon";
import { createJSONStorage, persist } from "zustand/middleware";
import { factsFrom, type Answer, type Answers, type Fact, type Question } from "@/lib/flow/questions";
import type { PlanResult, ReportResult, SplitResult, StackOption, StackResult } from "@/lib/flow/schema";
import type { Level } from "@/lib/levels";

/** A sub-step the user can keep or drop. Nex's suggestions plus any the user added. */
export interface SubStep {
  name: string;
  detail: string;
  icon: StepIcon;
  chosen: boolean;
  custom: boolean;
}

export type FlowStep = "steps" | "questions" | "plan" | "stack" | "report";

/** One idea's journey. Plans are paid for, so they survive a refresh within the tab. */
export interface Session {
  title: string;
  /** Nex's one-line read of what the idea is about. */
  about: string;
  subSteps: SubStep[];
  /** Written for this idea once the sub-steps are picked; null until then. */
  questions: Question[] | null;
  answers: Answers;
  question: number;
  plan: PlanResult | null;
  /** Levels the user picked instead of Nex's recommendation, by sub-step index. */
  levelPicks: Record<number, Level>;
  stack: StackResult | null;
  /** Options the user picked instead of Nex's recommendation, by sub-step index. */
  toolPicks: Record<number, number>;
  /** Cards changed through Ask Nex ("plan:2", "stack:0"), with what changed. */
  changes: Record<string, string>;
  /** The closing report, written from the stack as it stood; cleared when the stack changes. */
  report: ReportResult | null;
  model: string;
  at: FlowStep;
}

export const sessionKey = (idea: string) => idea.trim().toLowerCase().replace(/\s+/g, " ");

export function newSession(split: SplitResult, model: string): Session {
  return {
    title: split.title,
    about: split.about,
    subSteps: split.steps.map((s) => ({ name: s.name, detail: s.detail, icon: s.icon, chosen: s.core, custom: false })),
    questions: null,
    answers: [],
    question: 0,
    plan: null,
    levelPicks: {},
    stack: null,
    toolPicks: {},
    changes: {},
    report: null,
    model,
    at: "steps",
  };
}

export const chosenSteps = (s: Session) => s.subSteps.filter((x) => x.chosen);

export const sessionFacts = (s: Session): Fact[] => (s.questions ? factsFrom(s.questions, s.answers) : []);

/** Everything planned downstream of the steps and answers. */
const cleared = { plan: null, levelPicks: {}, stack: null, toolPicks: {}, changes: {}, report: null } satisfies Partial<Session>;

/**
 * Changing the steps or answers invalidates what was planned from them. The questions are about the
 * idea as a whole, so they (and their answers) survive a change of sub-steps.
 */
export function withSubSteps(s: Session, subSteps: SubStep[]): Session {
  return { ...s, subSteps, ...cleared };
}

/** The level in use for a sub-step: the user's pick, else Nex's recommendation. */
export const levelOf = (s: Session, index: number): Level => s.levelPicks[index] ?? s.plan!.steps[index].level;

/** A different level for one step. The stack was built for the old levels, so it is cleared. */
export function withLevel(s: Session, index: number, level: Level, note?: string): Session {
  const levelPicks = { ...s.levelPicks };
  if (level === s.plan?.steps[index]?.level) delete levelPicks[index];
  else levelPicks[index] = level;
  const changes = Object.fromEntries(Object.entries(s.changes).filter(([k]) => k.startsWith("plan:")));
  if (note) changes[`plan:${index}`] = note;
  else delete changes[`plan:${index}`];
  return { ...s, levelPicks, stack: null, toolPicks: {}, changes, report: null };
}

/** Pick one of a step's tool options. */
export function withToolPick(s: Session, index: number, option: number): Session {
  if (s.toolPicks[index] === option) return s;
  return { ...s, toolPicks: { ...s.toolPicks, [index]: option }, report: null };
}

/** Add a tool Nex proposed in a chat as a step's option, and pick it. */
export function withNewTool(s: Session, index: number, option: StackOption, note: string): Session {
  if (!s.stack) return s;
  let picked = 0;
  const items = s.stack.items.map((it) => {
    if (it.index !== index) return it;
    const options = [...it.options, option];
    picked = options.length - 1;
    return { ...it, options };
  });
  return {
    ...s,
    stack: { ...s.stack, items },
    toolPicks: { ...s.toolPicks, [index]: picked },
    changes: { ...s.changes, [`stack:${index}`]: note },
    report: null,
  };
}

export function withAnswer(s: Session, index: number, value: Answer): Session {
  const before = s.answers[index];
  if (before && before.length === value.length && before.every((v, i) => v === value[i])) return s;
  const answers = [...s.answers];
  answers[index] = value;
  return { ...s, answers, ...cleared };
}

interface FlowState {
  sessions: Record<string, Session>;
  set: (idea: string, session: Session) => void;
}

export const useFlowStore = create<FlowState>()(
  persist(
    (set) => ({
      sessions: {},
      set: (idea, session) => set((st) => ({ sessions: { ...st.sessions, [sessionKey(idea)]: session } })),
    }),
    // Per tab: a refresh keeps the plan, a new tab starts fresh. Works the same without storage.
    {
      name: "ai-fit-check-flow",
      version: 6,
      storage: createJSONStorage(() => sessionStorage),
      // Sessions from an older shape are simply dropped: the idea plans again.
      migrate: () => ({ sessions: {} }) as unknown as FlowState,
    }
  )
);
