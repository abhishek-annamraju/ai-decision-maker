"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { pruneAnswers, type Answers, type QuestionId } from "@/lib/flow/questions";
import type { PlanResult, SplitResult, StackResult } from "@/lib/flow/schema";

/** A sub-step the user can keep or drop. Nex's suggestions plus any the user added. */
export interface SubStep {
  name: string;
  detail: string;
  chosen: boolean;
  custom: boolean;
}

export type FlowStep = "steps" | "questions" | "plan" | "stack";

/** One idea's journey. Plans are paid for, so they survive a refresh within the tab. */
export interface Session {
  title: string;
  subSteps: SubStep[];
  answers: Answers;
  /** Answers Nex pre-selected from the idea, shown as its guess until the user changes them. */
  guesses: Answers;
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
    subSteps: split.steps.map((s) => ({ name: s.name, detail: s.detail, chosen: s.core, custom: false })),
    answers: { ...split.guesses },
    guesses: { ...split.guesses },
    question: 0,
    plan: null,
    stack: null,
    model,
    at: "steps",
  };
}

export const chosenSteps = (s: Session) => s.subSteps.filter((x) => x.chosen);

/** Changing the steps or answers invalidates what was planned from them. */
export function withSubSteps(s: Session, subSteps: SubStep[]): Session {
  return { ...s, subSteps, plan: null, stack: null };
}

export function withAnswer(s: Session, id: QuestionId, value: string): Session {
  if (s.answers[id] === value) return s;
  return { ...s, answers: pruneAnswers({ ...s.answers, [id]: value }), plan: null, stack: null };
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
    { name: "ai-fit-check-flow", version: 1, storage: createJSONStorage(() => sessionStorage) }
  )
);
