import type { IconName } from "@/components/ui/Icon";
import type { Beat, PlayerStep, Scene } from "@/lib/demo/player";
import type { Answers, Fact, Question } from "@/lib/flow/questions";
import type { PlanResult, ReportResult, StackResult } from "@/lib/flow/schema";
import type { SubStep } from "@/lib/flow/store";

/**
 * Everything a guided demo plays: one idea's data, written as the agents would return it (so no
 * model is called), and the timeline over the app's six steps. /deltek-demo and /demo are two of these.
 * Scene ids follow one convention so the screens know what to show: "idea-type" types the idea,
 * "steps-next" shows every sub-step kept, and `questionAt` says which question each question moment opens on.
 */
export interface DemoExample {
  title: { main: string; sub: string };
  tagline: string;
  cover: { icon: IconName; title: string; text: string };
  endNote: string;
  /** Nex's line on the idea screen, about the example's company. */
  nexLine: string;
  idea: string;
  planTitle: string;
  /** The sub-steps Nex suggests (one unticked), and all of them kept. */
  steps: SubStep[];
  kept: SubStep[];
  questions: Question[];
  answers: Answers;
  facts: Fact[];
  plan: PlanResult;
  stack: StackResult;
  report: ReportResult;
  questionAt: Record<string, number>;
  stepsPlayed: PlayerStep[];
  beats: Beat<Scene>[];
  keyStep: number;
}
