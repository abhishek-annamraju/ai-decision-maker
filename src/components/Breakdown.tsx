import { TIERS, tierName } from '../data/catalog';
import { fitOf, noModelSteps } from '../engine/engine';
import type { Mission, Run, TierId } from '../engine/types';

interface Props {
  mission: Mission;
  run: Run;
  onChoose: (stepId: string, tier: TierId) => void;
  onNext: () => void;
}

const FIT_COPY = {
  ideal: { tone: 'good', title: 'Spot on.' },
  acceptable: { tone: 'ok', title: 'Reasonable call.' },
  over: { tone: 'nudge', title: 'Not quite: this climbs higher than it needs to.' },
  under: { tone: 'nudge', title: 'Not quite: AI would add real value here.' },
} as const;

export function Breakdown({ mission, run, onChoose, onNext }: Props) {
  const total = mission.steps.length;

  if (run.stepIndex >= total) {
    const none = noModelSteps(mission, run);
    return (
      <div className="stage">
        <p className="eyebrow">Break it down · complete</p>
        <h2 className="stage__title">
          {none} of {total} steps need no model.
        </h2>
        <p className="lead">
          {none >= total - 1
            ? 'This idea barely needs AI. That is a good outcome, not a failure.'
            : 'AI belongs in a few places, not everywhere. Next, the real world pushes back: data, cost, rules and people.'}
        </p>
        <ol className="summary">
          {mission.steps.map((s) => {
            const t = run.stepTiers[s.id]!;
            return (
              <li key={s.id} className="summary__row">
                <span>{s.name}</span>
                <span className="tag" data-tier={t}>
                  {tierName(t)}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="actions">
          <button className="btn btn--primary" onClick={onNext} autoFocus>
            Start the decisions
          </button>
        </div>
      </div>
    );
  }

  const step = mission.steps[run.stepIndex];
  const chosen = run.stepTiers[step.id];
  const first = run.firstCalls[step.id];
  const fit = first ? FIT_COPY[fitOf(step, first)] : null;
  const isLast = run.stepIndex === total - 1;

  return (
    <div className="stage">
      <p className="eyebrow">
        Break it down · step {run.stepIndex + 1} of {total}
      </p>
      <h2 className="stage__title">{step.name}</h2>
      <p className="lead">{step.detail}</p>

      <fieldset className="tier-pick" disabled={!!first}>
        <legend>How much AI does this step need? Climb only as high as you must.</legend>
        <div className="tier-pick__ladder">
          {TIERS.map((t) => {
            const isChosen = chosen === t.id;
            const isIdeal = !!first && t.id === step.ideal;
            return (
              <button
                key={t.id}
                type="button"
                className={`tier${isChosen ? ' is-chosen' : ''}${isIdeal ? ' is-ideal' : ''}`}
                data-tier={t.id}
                aria-pressed={isChosen}
                onClick={() => onChoose(step.id, t.id)}
              >
                <span className="tier__name">{t.name}</span>
                <span className="tier__example">{t.example}</span>
                {isIdeal && <span className="tier__badge">Recommended</span>}
              </button>
            );
          })}
        </div>
      </fieldset>

      {fit && first && (
        <div className={`reveal reveal--${fit.tone}`} role="status">
          <p className="reveal__title">{fit.title}</p>
          <p>{step.why}</p>
          <div className="actions">
            {chosen !== step.ideal && (
              <button className="btn" onClick={() => onChoose(step.id, step.ideal)}>
                Switch to {tierName(step.ideal)}
              </button>
            )}
            <button className="btn btn--primary" onClick={onNext} autoFocus>
              {isLast ? 'See the breakdown' : 'Next step'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
