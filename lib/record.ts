import { DEFAULT_MODEL, ENVS, METERS, MODELS, tierName } from '@/lib/catalog';
import { ctxOf, meters, meterStatus, monthlyCost, noModelSteps, optionInsight, usesGenAI, verdict } from '@/lib/engine';
import type { Mission, Run } from '@/lib/types';

const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

/** One-page decision record as Markdown, for pasting into Confluence or a doc. */
export function decisionRecord(mission: Mission, run: Run): string {
  const m = meters(mission, run);
  const cost = monthlyCost(mission, run);
  const v = verdict(m);
  const ctx = ctxOf(run);
  const lines: string[] = [];

  lines.push(`# AI decision record: ${mission.title}`);
  lines.push('');
  lines.push(`**Verdict:** ${v.headline}`);
  lines.push(`**Team:** ${mission.team} · **Volume:** ${mission.volume.amount.toLocaleString('en-US')} ${mission.volume.unit}`);
  lines.push(
    `**Estimated running cost:** ${usd(cost.total)}/month (budget ${usd(mission.budgetMonthly)}) · models ${usd(cost.models)}, hosting ${usd(cost.hosting)}, add-ons ${usd(cost.addOns)}`,
  );
  lines.push(`**Steps needing no model:** ${noModelSteps(mission, run)} of ${mission.steps.length}`);
  if (mission.ai) {
    lines.push(`**Idea:** ${mission.persona.quote}`);
    lines.push(`**Nex’s recommendation:** ${mission.ai.recommendation}`);
    for (const w of mission.ai.watchOuts) lines.push(`- Watch-out: ${w}`);
    lines.push(`_Planned by four agents (intake, splitter, planner, advisor) running ${mission.ai.model}._`);
  }
  lines.push('');
  lines.push('## Approach per step');
  for (const s of mission.steps) {
    const t = run.stepTiers[s.id];
    lines.push(`- **${s.name}:** ${t ? tierName(t) : 'not decided'}${t === s.ideal ? '' : ` (recommended: ${tierName(s.ideal)})`}`);
  }
  lines.push('');
  lines.push('## Build');
  const model = run.build.model
    ? MODELS[run.build.model].name
    : usesGenAI(ctx)
      ? `${MODELS[DEFAULT_MODEL].name} (assumed)`
      : 'n/a';
  lines.push(`- Model: ${model}`);
  lines.push(`- Environment: ${run.build.env ? ENVS[run.build.env].name : 'n/a'}`);
  lines.push(`- Region: ${run.build.region ?? 'n/a'}`);
  lines.push(`- Guardrails: ${run.build.guardrails.length ? run.build.guardrails.join('; ') : 'none'}`);
  lines.push('');
  lines.push('## Scorecard');
  for (const meter of METERS) {
    lines.push(`- ${meter.name}: ${m[meter.id]} (${meterStatus(meter.id, m[meter.id])})`);
  }
  lines.push('');
  lines.push('## Decisions and trade-offs');
  for (const a of run.answers) {
    const card = mission.cards.find((c) => c.id === a.cardId)!;
    const option = card.options.find((o) => o.id === a.optionId)!;
    lines.push(`- **${card.lever}:** ${option.label}. ${optionInsight(option, ctx)}`);
  }
  lines.push('');
  lines.push(`> ${mission.lesson}`);
  lines.push('');
  lines.push('_Costs are illustrative estimates for comparing options, not vendor quotes._');
  return lines.join('\n');
}
