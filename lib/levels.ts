/** The levels of AI a step can use, lowest first. A step should climb only as high as it needs. */
export const LEVEL_IDS = ["none", "automation", "ml", "llm", "agent"] as const;
export type Level = (typeof LEVEL_IDS)[number];

export interface LevelInfo {
  id: Level;
  name: string;
  /** Plain words for what this level is. */
  plain: string;
}

export const LEVELS: Record<Level, LevelInfo> = {
  none: { id: "none", name: "No AI", plain: "Rules, a formula or a person" },
  automation: { id: "automation", name: "Automation", plain: "Scripted steps between systems, no model" },
  ml: { id: "ml", name: "Classic ML", plain: "A trained model that sorts, predicts, reads or searches" },
  llm: { id: "llm", name: "Language model", plain: "Reads and writes free text" },
  agent: { id: "agent", name: "AI agent", plain: "A language model that plans and acts in other systems" },
};

/** Levels that run a model, so they get a model, hosting and a running cost in the tech stack. */
export const usesModel = (level: Level) => level === "ml" || level === "llm" || level === "agent";

export const isLevel = (value: string): value is Level => (LEVEL_IDS as readonly string[]).includes(value);
