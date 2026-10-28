import type { DeltaMeterId, EnvId, MeterId, ModelId, TierId } from '@/lib/types';

// All prices are illustrative order-of-magnitude figures for teaching trade-offs,
// not vendor quotes. The UI labels them as estimates.

export interface TierInfo {
  id: TierId;
  name: string;
  short: string;
  example: string;
}

/** The ladder. Order matters: a step should climb only as high as it needs. */
export const TIERS: TierInfo[] = [
  { id: 'none', name: 'No AI', short: 'No AI', example: 'Rules, a spreadsheet formula, or a person' },
  { id: 'automation', name: 'Automation workflow', short: 'Automate', example: 'Scripted steps, integrations, n8n-style flows' },
  { id: 'ml', name: 'Specialist ML', short: 'ML', example: 'Classifiers, forecasts, search, speech-to-text' },
  { id: 'llm', name: 'LLM', short: 'LLM', example: 'Drafting, summarising, answering from documents' },
  { id: 'agent', name: 'Agent', short: 'Agent', example: 'An LLM that plans and takes actions in other systems' },
];

export const TIER_INDEX: Record<TierId, number> = Object.fromEntries(
  TIERS.map((t, i) => [t.id, i]),
) as Record<TierId, number>;

export const tierName = (id: TierId) => TIERS[TIER_INDEX[id]].name;

/** Per-call price for the cheap tiers. */
export const TIER_CALL_COST: Record<'none' | 'automation' | 'ml', number> = {
  none: 0,
  automation: 0.0005,
  ml: 0.001,
};

/** Agents plan, call tools and retry: roughly several model calls per task. */
export const AGENT_CALL_MULTIPLIER = 4;

export interface ModelInfo {
  id: ModelId;
  name: string;
  pricePerCall: number;
}

export const MODELS: Record<ModelId, ModelInfo> = {
  small: { id: 'small', name: 'Small, fast model', pricePerCall: 0.002 },
  routed: { id: 'routed', name: 'Small model, escalate hard cases to mid-size', pricePerCall: 0.004 },
  mid: { id: 'mid', name: 'Mid-size model', pricePerCall: 0.01 },
  frontier: { id: 'frontier', name: 'Frontier model', pricePerCall: 0.04 },
  open: { id: 'open', name: 'Open-weight model, self-hosted', pricePerCall: 0.0008 },
};

/** Model assumed for cost estimates before the player picks one. */
export const DEFAULT_MODEL: ModelId = 'mid';

export interface EnvInfo {
  id: EnvId;
  name: string;
  monthly: number;
}

export const ENVS: Record<EnvId, EnvInfo> = {
  public: { id: 'public', name: 'Public AI API', monthly: 0 },
  managed: { id: 'managed', name: 'Managed AI service in our cloud account', monthly: 300 },
  govcloud: { id: 'govcloud', name: 'Government cloud region', monthly: 1500 },
  private: { id: 'private', name: 'Self-hosted in our private cloud', monthly: 3500 },
};

/** Caching and batching cut repeated model spend by roughly this share. */
export const CACHING_DISCOUNT = 0.4;

export interface MeterInfo {
  id: MeterId;
  name: string;
  /** For risk, lower is better. */
  higherIsBetter: boolean;
  help: string;
}

export const METERS: MeterInfo[] = [
  { id: 'budget', name: 'Budget', higherIsBetter: true, help: 'Headroom left after the estimated monthly running cost.' },
  { id: 'risk', name: 'Risk', higherIsBetter: false, help: 'Compliance, data and error exposure. Lower is better.' },
  { id: 'speed', name: 'Speed', higherIsBetter: true, help: 'How fast this can launch and respond.' },
  { id: 'trust', name: 'Trust', higherIsBetter: true, help: 'How likely employees are to adopt it.' },
  { id: 'value', name: 'Value', higherIsBetter: true, help: 'Hours and money saved for the business.' },
];

export const DELTA_METERS: DeltaMeterId[] = ['risk', 'speed', 'trust', 'value'];

/** Illustrative running cost of 1,000 tasks on each rung (LLM and agent at the default model size). */
export function costPer1000(tier: TierId): number {
  if (tier === 'none' || tier === 'automation' || tier === 'ml') return TIER_CALL_COST[tier] * 1000;
  const base = MODELS[DEFAULT_MODEL].pricePerCall * 1000;
  return tier === 'agent' ? base * AGENT_CALL_MULTIPLIER : base;
}
