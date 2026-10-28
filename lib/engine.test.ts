import { describe, expect, it } from 'vitest';
import { MISSIONS, missionById } from '@/lib/missions';
import {
  answerCard,
  chooseTier,
  ctxOf,
  lockReason,
  meters,
  monthlyCost,
  nextCard,
  newRun,
  noModelSteps,
  recommendedId,
  verdict,
} from '@/lib/engine';
import type { Mission, Run, TierId } from '@/lib/types';

/** Plays every card, picking the recommended option (or the given scene choice). */
function playCards(mission: Mission, run: Run, scene: Record<string, string> = {}): Run {
  let r = run;
  for (let card = nextCard(mission, r); card; card = nextCard(mission, r)) {
    const ctx = ctxOf(r);
    const pick =
      scene[card.id] ??
      recommendedId(card, ctx) ??
      card.options.find((o) => !lockReason(o, ctx))!.id;
    r = answerCard(mission, r, card.id, pick);
  }
  return r;
}

function withTiers(mission: Mission, pick: (ideal: TierId) => TierId): Run {
  return mission.steps.reduce((r, s) => chooseTier(r, s.id, pick(s.ideal)), newRun(mission));
}

describe('recommended play', () => {
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s ends ready to pilot', (_id, mission) => {
    const run = playCards(mission, withTiers(mission, (ideal) => ideal));
    const m = meters(mission, run);
    expect(verdict(m).level, JSON.stringify(m)).toBe('ready');
    expect(monthlyCost(mission, run).total).toBeLessThanOrEqual(mission.budgetMonthly);
  });

  it('RFP recommended path also holds when the bid contains CUI', () => {
    const mission = missionById('rfp')!;
    const run = playCards(mission, withTiers(mission, (i) => i), { data: 'cui' });
    expect(run.build.env).toBe('govcloud');
    expect(verdict(meters(mission, run)).level).not.toBe('rework');
  });
});

describe('AI everywhere', () => {
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s needs rework when every step is an agent', (_id, mission) => {
    const run = playCards(mission, withTiers(mission, () => 'agent'));
    expect(verdict(meters(mission, run)).level).toBe('rework');
  });
});

describe('branching', () => {
  const rfp = missionById('rfp')!;
  const base = withTiers(rfp, (i) => i);

  it('only asks geopolitics questions when the bid contains CUI', () => {
    const pub = answerCard(rfp, base, 'data', 'public');
    const cui = answerCard(rfp, base, 'data', 'cui');
    const seen = (r: Run) => {
      const ids: string[] = [];
      const done = playCards(rfp, r);
      done.answers.forEach((a) => ids.push(a.cardId));
      return ids;
    };
    expect(seen(pub)).not.toContain('geo');
    expect(seen(cui)).toContain('geo');
  });

  it('locks the public API for CUI', () => {
    const cui = answerCard(rfp, base, 'data', 'cui');
    const env = nextCard(rfp, cui)!;
    expect(env.id).toBe('env');
    const pub = env.options.find((o) => o.id === 'public')!;
    expect(lockReason(pub, ctxOf(cui))).toMatch(/CUI/);
    expect(() => answerCard(rfp, cui, 'env', 'public')).toThrow(/locked/);
  });

  it('skips hosting entirely when no step uses a model', () => {
    const commission = missionById('commission')!;
    const run = playCards(commission, withTiers(commission, (i) => i));
    const ids = run.answers.map((a) => a.cardId);
    expect(ids).toContain('env-rules');
    expect(ids).not.toContain('env-ai');
    expect(noModelSteps(commission, run)).toBe(5);
    expect(monthlyCost(commission, run).hosting).toBe(0);
  });
});

describe('cost', () => {
  it('a usage spike raises cost and caching brings it back down', () => {
    const sales = missionById('sales')!;
    let run = withTiers(sales, (i) => i);
    run = answerCard(sales, run, 'env', 'managed');
    const before = monthlyCost(sales, run).total;
    const spiked = answerCard(sales, run, 'spike', 'approve');
    const trimmed = answerCard(sales, run, 'spike', 'trim');
    expect(monthlyCost(sales, spiked).total).toBeGreaterThan(before * 2);
    expect(monthlyCost(sales, trimmed).total).toBeLessThan(monthlyCost(sales, spiked).total);
  });

  it('frontier drafting costs about 4x mid-size', () => {
    const rfp = missionById('rfp')!;
    const run = chooseTier(newRun(rfp), 'draft', 'llm');
    const mid = monthlyCost(rfp, answerCard(rfp, run, 'model', 'mid')).models;
    const frontier = monthlyCost(rfp, answerCard(rfp, run, 'model', 'frontier')).models;
    expect(frontier / mid).toBeCloseTo(4, 1);
  });
});

describe('mission data', () => {
  it.each(MISSIONS.map((m) => [m.id, m] as const))('%s recommendations point at real options', (_id, mission) => {
    for (const card of mission.cards) {
      if (typeof card.recommended === 'string') {
        expect(card.options.map((o) => o.id)).toContain(card.recommended);
      }
    }
  });
});
