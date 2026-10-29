/** The levels of AI a step can use, lowest first. A step should climb only as high as it needs. */
import type { IconName } from "@/components/ui/Icon";

export const LEVEL_IDS = ["none", "automation", "ml", "llm", "agent"] as const;
export type Level = (typeof LEVEL_IDS)[number];

export interface LevelInfo {
  id: Level;
  name: string;
  /** Plain words for what this level is. */
  plain: string;
  /** What it does, in two or three words, for the legend. */
  does: string;
  /** The level inside a sentence, e.g. "Why a language model?". */
  phrase: string;
  icon: IconName;
}

export const LEVELS: Record<Level, LevelInfo> = {
  none: { id: "none", name: "No AI", plain: "Rules, a formula or a person", does: "Rules or a person", phrase: "no AI", icon: "people" },
  automation: { id: "automation", name: "Automation", plain: "Scripted steps between systems, no model", does: "No model needed", phrase: "automation", icon: "gear" },
  ml: { id: "ml", name: "Classic ML", plain: "A trained model that sorts, predicts, reads or searches", does: "Find, sort & predict", phrase: "classic ML", icon: "chart" },
  llm: { id: "llm", name: "Language model", plain: "Reads and writes free text", does: "Understand & write", phrase: "a language model", icon: "chat" },
  agent: { id: "agent", name: "AI agent", plain: "A language model that plans and acts in other systems", does: "Plan & act", phrase: "an AI agent", icon: "send" },
};

/** Levels that run a model, so they get a model, hosting and a running cost in the tech stack. */
export const usesModel = (level: Level) => level === "ml" || level === "llm" || level === "agent";

export const isLevel = (value: string): value is Level => (LEVEL_IDS as readonly string[]).includes(value);
