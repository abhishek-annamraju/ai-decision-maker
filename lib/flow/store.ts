"use client";

import { create } from "zustand";
import type { StepIcon } from "@/components/ui/Icon";
import { createJSONStorage, persist } from "zustand/middleware";
import { factsFrom, type Answer, type Answers, type Fact, type Question } from "@/lib/flow/questions";
import type { PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";

/** A sub-step the user can keep or drop. Nex's suggestions plus any the user added. */
export interface SubStep {
  name: string;
  detail: string;
  icon: StepIcon;
  chosen: boolean;
  custom: boolean;
}

export type FlowStep = "steps" | "questions" | "plan" | "stack";

/** One idea's journey. Plans are paid for, so they survive a refresh within the tab. */
export interface Session {
  title: string;
  subSteps: SubStep[];
  /** Written for this idea once the sub-steps are picked; null until then. */
  questions: Question[] | null;
  answers: Answers;
  question: number;
  plan: PlanResult | null;
  stack: StackResult | null;
  model: string;
  at: FlowStep;
}

export const sessionKey = (idea: string) => idea.trim().toLowerCase().replace(/\s+/g, " ");

export function newSession(split: SplitResult, model: string): Session {
  return {
    title: split.title,
    subSteps: split.steps.map((s) => ({ name: s.name, detail: s.detail, icon: s.icon, chosen: s.core, custom: false })),
    questions: null,
    answers: [],
    question: 0,
    plan: null,
    stack: null,
    model,
    at: "steps",
  };
}

export const chosenSteps = (s: Session) => s.subSteps.filter((x) => x.chosen);

export const sessionFacts = (s: Session): Fact[] => (s.questions ? factsFrom(s.questions, s.answers) : []);

/**
 * Changing the steps or answers invalidates what was planned from them. The questions are about the
 * idea as a whole, so they (and their answers) survive a change of sub-steps.
 */
export function withSubSteps(s: Session, subSteps: SubStep[]): Session {
  return { ...s, subSteps, plan: null, stack: null };
}

export function withAnswer(s: Session, index: number, value: Answer): Session {
  const before = s.answers[index];
  if (before && before.length === value.length && before.every((v, i) => v === value[i])) return s;
  const answers = [...s.answers];
  answers[index] = value;
  return { ...s, answers, plan: null, stack: null };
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
      version: 4,
      storage: createJSONStorage(() => sessionStorage),
      // Sessions from an older shape are simply dropped: the idea plans again.
      migrate: () => ({ sessions: {} }) as unknown as FlowState,
    }
  )
);
