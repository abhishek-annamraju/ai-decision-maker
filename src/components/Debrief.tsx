import { useState } from 'react';
import { METERS, tierName } from '../data/catalog';
import {
  ctxOf,
  fitOf,
  meters,
  monthlyCost,
  noModelSteps,
  optionInsight,
  recommendedId,
  verdict,
} from '../engine/engine';
import { decisionRecord } from '../engine/record';
import type { MeterId, Mission, Run } from '../engine/types';
import { Meters } from './Meters';

interface Props {
  mission: Mission;
  run: Run;
  previous: Record<MeterId, number> | null;
  onReplay: () => void;
  onHome: () => void;
}

export function Debrief({ mission, run, previous, onReplay, onHome }: Props) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const m = meters(mission, run);
  const v = verdict(m);
  const cost = monthlyCost(mission, run);
  const ctx = ctxOf(run);
  const calls = mission.steps.filter((s) => {
    const f = fitOf(s, run.firstCalls[s.id] ?? s.ideal);
    return f === 'ideal' || f === 'acceptable';
  }).length;

  const record = () => decisionRecord(mission, run);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(record());
      setCopied('done');
    } catch {
      setCopied('failed');
    }
  };

  const download = () => {
    const blob = new Blob([record()], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ai-decision-record-${mission.id}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="stage debrief">
      <p className="eyebrow">Mission debrief · {mission.title}</p>
      <h2 className={`stage__title verdict verdict--${v.level}`}>{v.headline}</h2>
      {v.weak.length > 0 && (
        <p className="lead">
          Watch: {v.weak.map((id) => METERS.find((x) => x.id === id)!.name).join(', ')}.
        </p>
      )}

      <div className="debrief__stats">
        <div className="stat">
          <span className="stat__num">
            {noModelSteps(mission, run)}/{mission.steps.length}
          </span>
          <span className="stat__label">steps need no model</span>
        </div>
        <div className="stat">
          <span className="stat__num">${cost.total.toLocaleString('en-US')}</span>
          <span className="stat__label">est. per month (budget ${mission.budgetMonthly.toLocaleString('en-US')})</span>
        </div>
        <div className="stat">
          <span className="stat__num">
            {calls}/{mission.steps.length}
          </span>
          <span className="stat__label">first ladder calls on target</span>
        </div>
      </div>

      <div className="debrief__meters">
        <Meters values={m} />
        {previous && (
          <p className="hint">
            Last run:{' '}
            {METERS.map((x) => `${x.name} ${previous[x.id]}`).join(' · ')}
          </p>
        )}
      </div>

      <blockquote className="lesson">{mission.lesson}</blockquote>

      <h3 className="section-title">Your calls vs recommended</h3>
      <ul className="calls">
        {mission.steps.map((s) => {
          const t = run.stepTiers[s.id]!;
          const match = t === s.ideal;
          return (
            <li key={s.id} className={match ? 'is-match' : 'is-diff'}>
              <span className="calls__what">{s.name}</span>
              <span className="calls__yours">{tierName(t)}</span>
              {!match && <span className="calls__rec">Recommended: {tierName(s.ideal)}</span>}
            </li>
          );
        })}
        {run.answers.map((a) => {
          const card = mission.cards.find((c) => c.id === a.cardId)!;
          const option = card.options.find((o) => o.id === a.optionId)!;
          const rec = recommendedId(card, ctx);
          const match = !rec || rec === a.optionId;
          return (
            <li key={a.cardId} className={match ? 'is-match' : 'is-diff'}>
              <span className="calls__what">{card.lever}</span>
              <span className="calls__yours">{option.label}</span>
              {!match && (
                <span className="calls__rec">
                  Recommended: {card.options.find((o) => o.id === rec)!.label}
                </span>
              )}
              <span className="calls__why">{optionInsight(option, ctx)}</span>
            </li>
          );
        })}
      </ul>

      <div className="actions actions--wrap">
        <button className="btn btn--primary" onClick={copy}>
          Copy decision record
        </button>
        <button className="btn" onClick={download}>
          Download .md
        </button>
        <button className="btn" onClick={onReplay}>
          Replay with different choices
        </button>
        <button className="btn btn--ghost" onClick={onHome}>
          All missions
        </button>
      </div>
      <p className="hint" role="status">
        {copied === 'done' && 'Copied. Paste it into Confluence or a doc.'}
        {copied === 'failed' && 'Copy was blocked by the browser. Use Download instead.'}
      </p>
    </div>
  );
}
