// Core vocabulary for the game. Missions are pure data built from these types;
// the engine turns a player's choices into meters, a live build and a cost.

export type TierId = 'none' | 'automation' | 'ml' | 'llm' | 'agent';

export type ModelId = 'small' | 'routed' | 'mid' | 'frontier' | 'open';

export type EnvId = 'public' | 'managed' | 'govcloud' | 'private';

export type MeterId = 'budget' | 'risk' | 'speed' | 'trust' | 'value';

/** Meters that move by deltas. Budget is derived from the monthly cost. */
export type DeltaMeterId = Exclude<MeterId, 'budget'>;

export type Deltas = Partial<Record<DeltaMeterId, number>>;

export type MeterStatus = 'good' | 'watch' | 'bad';

export interface Build {
  model: ModelId | null;
  env: EnvId | null;
  region: string | null;
  guardrails: string[];
  caching: boolean;
  /** Multiplies mission volume (e.g. a usage-spike curveball). */
  volumeMultiplier: number;
  /** Fixed monthly spend on bought tools / add-ons, in USD. */
  addOnMonthly: number;
}

export type Flags = Record<string, string | boolean>;

/** Read-only view of a run that card conditions and effects can inspect. */
export interface Ctx {
  stepTiers: Record<string, TierId | undefined>;
  build: Build;
  flags: Flags;
}

export interface Step {
  id: string;
  name: string;
  /** What happens in this step today, in one line. */
  detail: string;
  ideal: TierId;
  /** Tiers that are reasonable but not the best call (partial credit, no penalty). */
  acceptable?: TierId[];
  /** Must give the same answer every time (math, rules, payments). */
  deterministic?: boolean;
  /** Accountability step: a person must own this decision. */
  humanGate?: boolean;
  /** Model calls per unit of mission volume when this step uses a model. */
  callsPerUnit: number;
  /** Relative size of each call (long transcripts cost more than short answers). */
  sizeFactor?: number;
  /** Per-call cost override for the specialist-ML tier (e.g. speech-to-text). */
  mlCost?: number;
  /** Value gained when the tier is right. */
  value: number;
  /** Why the ideal tier is ideal. Shown after the player commits. */
  why: string;
}

export type CardKind = 'scene' | 'decision' | 'curveball' | 'people';

export interface BuildPatch {
  model?: ModelId;
  env?: EnvId;
  region?: string;
  addGuardrails?: string[];
  caching?: boolean;
  volumeMultiplier?: number;
  addOnMonthly?: number;
}

export interface CardOption {
  id: string;
  label: string;
  detail?: string;
  effects?: Deltas | ((ctx: Ctx) => Deltas);
  build?: BuildPatch;
  flags?: Flags;
  /** Short explanation shown after choosing: the trade-off, not a grade. */
  insight: string | ((ctx: Ctx) => string);
  /** Returns a reason string when the option is unavailable in this context. */
  lockedWhen?: (ctx: Ctx) => string | null;
}

export interface Card {
  id: string;
  kind: CardKind;
  /** Which lever this card pulls, e.g. "Data sensitivity", "Geopolitics". */
  lever: string;
  title: string;
  body: string;
  options: CardOption[];
  /** Card only appears when this returns true. Evaluated when it would be drawn. */
  when?: (ctx: Ctx) => boolean;
  /** Recommended option id. Absent on scene cards, which set the situation. */
  recommended?: string | ((ctx: Ctx) => string);
}

export interface Mission {
  id: string;
  title: string;
  /** A two-to-three word name for compact places like the home page tiles. */
  short?: string;
  tagline: string;
  team: string;
  persona: { name: string; role: string; quote: string };
  today: string[];
  volume: { amount: number; unit: string };
  budgetMonthly: number;
  start: Record<DeltaMeterId, number>;
  steps: Step[];
  cards: Card[];
  /** Lesson revealed in the debrief. */
  lesson: string;
  /** Starting situation, e.g. a data sensitivity already known before the first card. */
  initialFlags?: Flags;
  /** Set when Nex's agents planned a visitor's own idea, so the UI can show their advice. */
  ai?: {
    model: string;
    recommendation: string;
    watchOuts: string[];
    dataSensitivity: string;
  };
}

export interface Answer {
  cardId: string;
  optionId: string;
}

export type Phase = 'brief' | 'breakdown' | 'cards' | 'debrief';

export interface Run {
  missionId: string;
  phase: Phase;
  stepTiers: Record<string, TierId | undefined>;
  /** Index into mission.steps during the breakdown phase. */
  stepIndex: number;
  /** Player's first call per step, before any switch to the recommendation. */
  firstCalls: Record<string, TierId>;
  build: Build;
  flags: Flags;
  deltas: Required<Deltas>;
  answers: Answer[];
}

export interface CostBreakdown {
  models: number;
  hosting: number;
  addOns: number;
  total: number;
}
