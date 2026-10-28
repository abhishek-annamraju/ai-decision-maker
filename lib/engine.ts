import {
  AGENT_CALL_MULTIPLIER,
  CACHING_DISCOUNT,
  DEFAULT_MODEL,
  DELTA_METERS,
  ENVS,
  MODELS,
  TIER_CALL_COST,
  TIER_INDEX,
} from '@/lib/catalog';
import type {
  Card,
  CardOption,
  CostBreakdown,
  Ctx,
  Deltas,
  DeltaMeterId,
  MeterId,
  MeterStatus,
  Mission,
  Run,
  Step,
  TierId,
} from '@/lib/types';

const clamp = (n: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));

export function newRun(mission: Mission): Run {
  return {
    missionId: mission.id,
    phase: 'brief',
    stepTiers: {},
    stepIndex: 0,
    firstCalls: {},
    build: {
      model: null,
      env: null,
      region: null,
      guardrails: [],
      caching: false,
      volumeMultiplier: 1,
      addOnMonthly: 0,
    },
    flags: { ...mission.initialFlags },
    deltas: { risk: 0, speed: 0, trust: 0, value: 0 },
    answers: [],
  };
}

export const ctxOf = (run: Run): Ctx => ({
  stepTiers: run.stepTiers,
  build: run.build,
  flags: run.flags,
});

// ---------------------------------------------------------------- breakdown

export function chooseTier(run: Run, stepId: string, tier: TierId): Run {
  return {
    ...run,
    stepTiers: { ...run.stepTiers, [stepId]: tier },
    firstCalls: stepId in run.firstCalls ? run.firstCalls : { ...run.firstCalls, [stepId]: tier },
  };
}

export type Fit = 'ideal' | 'acceptable' | 'over' | 'under';

export function fitOf(step: Pick<Step, "ideal" | "acceptable">, tier: TierId): Fit {
  if (tier === step.ideal) return 'ideal';
  if (step.acceptable?.includes(tier)) return 'acceptable';
  return TIER_INDEX[tier] > TIER_INDEX[step.ideal] ? 'over' : 'under';
}

/** What one step's tier choice does to the meters. */
export function stepDeltas(step: Step, tier: TierId): Required<Deltas> {
  const d = { risk: 0, speed: 0, trust: 0, value: 0 };
  const fit = fitOf(step, tier);
  if (fit === 'ideal') d.value += step.value;
  if (fit === 'acceptable') d.value += Math.round(step.value * 0.6);
  if (fit === 'over') {
    const gap = TIER_INDEX[tier] - TIER_INDEX[step.ideal];
    d.risk += gap * (step.deterministic ? 8 : 4);
    d.speed -= gap * 3;
    if (step.deterministic) d.trust -= gap * 3;
  }
  // A model in an accountability step means nobody owns the outcome.
  if (step.humanGate && tier !== 'none') {
    d.risk += 12;
    d.trust -= 8;
  }
  return d;
}

export function usesModels(ctx: Ctx): boolean {
  return Object.values(ctx.stepTiers).some((t) => t === 'ml' || t === 'llm' || t === 'agent');
}

export function usesGenAI(ctx: Ctx): boolean {
  return Object.values(ctx.stepTiers).some((t) => t === 'llm' || t === 'agent');
}

/** Steps that ended up needing no model at all (No AI or plain automation). */
export function noModelSteps(mission: Mission, run: Run): number {
  return mission.steps.filter((s) => {
    const t = run.stepTiers[s.id];
    return t === 'none' || t === 'automation';
  }).length;
}

// ---------------------------------------------------------------- cards

export function isAnswered(run: Run, cardId: string) {
  return run.answers.some((a) => a.cardId === cardId);
}

/** The next card to play: first unanswered card, in order, whose condition holds now. */
export function nextCard(mission: Mission, run: Run): Card | null {
  const ctx = ctxOf(run);
  return mission.cards.find((c) => !isAnswered(run, c.id) && (!c.when || c.when(ctx))) ?? null;
}

/** Cards still ahead given the current situation. Changes as choices change the context. */
export function remainingCards(mission: Mission, run: Run): number {
  const ctx = ctxOf(run);
  return mission.cards.filter((c) => !isAnswered(run, c.id) && (!c.when || c.when(ctx))).length;
}

export function lockReason(option: CardOption, ctx: Ctx): string | null {
  return option.lockedWhen ? option.lockedWhen(ctx) : null;
}

export function recommendedId(card: Card, ctx: Ctx): string | null {
  if (!card.recommended) return null;
  return typeof card.recommended === 'function' ? card.recommended(ctx) : card.recommended;
}

export function optionDeltas(option: CardOption, ctx: Ctx): Deltas {
  if (!option.effects) return {};
  return typeof option.effects === 'function' ? option.effects(ctx) : option.effects;
}

export function optionInsight(option: CardOption, ctx: Ctx): string {
  return typeof option.insight === 'function' ? option.insight(ctx) : option.insight;
}

export function answerCard(mission: Mission, run: Run, cardId: string, optionId: string): Run {
  const card = mission.cards.find((c) => c.id === cardId);
  const option = card?.options.find((o) => o.id === optionId);
  if (!card || !option) throw new Error(`Unknown card/option ${cardId}/${optionId}`);
  const ctx = ctxOf(run);
  if (lockReason(option, ctx)) throw new Error(`Option ${optionId} is locked`);

  const d = optionDeltas(option, ctx);
  const deltas = { ...run.deltas };
  for (const k of DELTA_METERS) deltas[k] += d[k] ?? 0;

  const p = option.build ?? {};
  const build = {
    ...run.build,
    ...(p.model && { model: p.model }),
    ...(p.env && { env: p.env }),
    ...(p.region && { region: p.region }),
    ...(p.caching !== undefined && { caching: p.caching }),
    ...(p.volumeMultiplier !== undefined && { volumeMultiplier: p.volumeMultiplier }),
    addOnMonthly: run.build.addOnMonthly + (p.addOnMonthly ?? 0),
    guardrails: [...run.build.guardrails, ...(p.addGuardrails ?? []).filter((g) => !run.build.guardrails.includes(g))],
  };

  return {
    ...run,
    deltas,
    build,
    flags: { ...run.flags, ...option.flags },
    answers: [...run.answers, { cardId, optionId }],
  };
}

// ---------------------------------------------------------------- cost & meters

export function stepMonthlyCost(mission: Mission, run: Run, step: Step): number {
  const tier = run.stepTiers[step.id];
  if (!tier || tier === 'none') return 0;
  const calls = mission.volume.amount * run.build.volumeMultiplier * step.callsPerUnit;
  if (tier === 'automation') return calls * TIER_CALL_COST.automation;
  if (tier === 'ml') return calls * (step.mlCost ?? TIER_CALL_COST.ml);
  const price = MODELS[run.build.model ?? DEFAULT_MODEL].pricePerCall * (step.sizeFactor ?? 1);
  const base = calls * price * (tier === 'agent' ? AGENT_CALL_MULTIPLIER : 1);
  return run.build.caching ? base * (1 - CACHING_DISCOUNT) : base;
}

export function monthlyCost(mission: Mission, run: Run): CostBreakdown {
  const models = mission.steps.reduce((sum, s) => sum + stepMonthlyCost(mission, run, s), 0);
  const hosting = usesModels(ctxOf(run)) && run.build.env ? ENVS[run.build.env].monthly : 0;
  const addOns = run.build.addOnMonthly;
  const r = (n: number) => Math.round(n);
  return { models: r(models), hosting, addOns, total: r(models) + hosting + addOns };
}

export function budgetScore(cost: number, budget: number): number {
  return Math.round(clamp(100 - (cost / budget) * 70));
}

export function meters(mission: Mission, run: Run): Record<MeterId, number> {
  const totals: Record<DeltaMeterId, number> = { ...mission.start };
  for (const step of mission.steps) {
    const tier = run.stepTiers[step.id];
    if (!tier) continue;
    const d = stepDeltas(step, tier);
    for (const k of DELTA_METERS) totals[k] += d[k];
  }
  for (const k of DELTA_METERS) totals[k] = Math.round(clamp(totals[k] + run.deltas[k]));
  return { budget: budgetScore(monthlyCost(mission, run).total, mission.budgetMonthly), ...totals };
}

export function meterStatus(id: MeterId, value: number): MeterStatus {
  if (id === 'risk') return value <= 40 ? 'good' : value <= 65 ? 'watch' : 'bad';
  if (id === 'speed') return value >= 45 ? 'good' : value >= 30 ? 'watch' : 'bad';
  return value >= 60 ? 'good' : value >= 40 ? 'watch' : 'bad';
}

export interface Verdict {
  level: 'ready' | 'workable' | 'rework';
  headline: string;
  weak: MeterId[];
}

export function verdict(m: Record<MeterId, number>): Verdict {
  const ids = Object.keys(m) as MeterId[];
  const bad = ids.filter((id) => meterStatus(id, m[id]) === 'bad');
  const watch = ids.filter((id) => meterStatus(id, m[id]) === 'watch');
  if (bad.length) return { level: 'rework', headline: 'Rework needed before a pilot', weak: [...bad, ...watch] };
  if (watch.length <= 1) return { level: 'ready', headline: 'Balanced build: ready to pilot', weak: watch };
  return { level: 'workable', headline: 'Workable, with watch-outs', weak: watch };
}
