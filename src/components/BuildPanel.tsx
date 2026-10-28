import { DEFAULT_MODEL, ENVS, MODELS, TIERS, TIER_INDEX } from '../data/catalog';
import { ctxOf, monthlyCost, noModelSteps, usesGenAI, usesModels } from '../engine/engine';
import type { Mission, Run } from '../engine/types';

const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

/** The live build: what the player has assembled so far and what it costs. */
export function BuildPanel({ mission, run }: { mission: Mission; run: Run }) {
  const cost = monthlyCost(mission, run);
  const decided = mission.steps.filter((s) => run.stepTiers[s.id]).length;
  const allDecided = decided === mission.steps.length;
  const needsHosting = usesModels(ctxOf(run));
  const over = cost.total > mission.budgetMonthly;

  return (
    <section className="build" aria-label="Your build">
      <h2 className="panel-title">Your build</h2>

      <ol className="build__steps">
        {mission.steps.map((s) => {
          const t = run.stepTiers[s.id];
          return (
            <li key={s.id} className="build__step">
              <span className="build__step-name">{s.name}</span>
              <span className="ladder" aria-label={t ? `Approach: ${TIERS[TIER_INDEX[t]].name}` : 'Not decided'}>
                {TIERS.map((tier) => (
                  <span
                    key={tier.id}
                    className={`ladder__rung${t === tier.id ? ' is-on' : ''}`}
                    data-tier={tier.id}
                    title={tier.name}
                  />
                ))}
              </span>
              <span className="build__tier">{t ? TIERS[TIER_INDEX[t]].short : '—'}</span>
            </li>
          );
        })}
      </ol>
      {allDecided && (
        <p className="build__tally">
          <strong>{noModelSteps(mission, run)}</strong> of {mission.steps.length} steps need no model
        </p>
      )}

      <dl className="build__slots">
        <div>
          <dt>Model</dt>
          <dd>
            {run.build.model ? (
              MODELS[run.build.model].name
            ) : usesGenAI(ctxOf(run)) ? (
              <span className="muted">Not chosen; cost assumes {MODELS[DEFAULT_MODEL].name.toLowerCase()}</span>
            ) : (
              <span className="muted">{allDecided ? 'Not needed' : 'Not chosen'}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Runs in</dt>
          <dd>
            {run.build.env ? (
              ENVS[run.build.env].name
            ) : (
              <span className="muted">{allDecided && !needsHosting ? 'Not needed' : 'Not chosen'}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Region</dt>
          <dd>{run.build.region ?? <span className="muted">—</span>}</dd>
        </div>
        <div>
          <dt>Guardrails</dt>
          <dd>
            {run.build.guardrails.length ? (
              <ul className="chips">
                {run.build.guardrails.map((g) => (
                  <li key={g} className="chip">
                    {g}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="muted">None yet</span>
            )}
          </dd>
        </div>
      </dl>

      <div className={`cost${over ? ' cost--over' : ''}`}>
        <div className="cost__total">
          <span>Est. monthly cost</span>
          <strong>{usd(cost.total)}</strong>
        </div>
        <div className="cost__budget">
          Budget {usd(mission.budgetMonthly)}
          {over && <span className="cost__flag"> · over budget</span>}
        </div>
        <div className="cost__parts">
          Models {usd(cost.models)} · Hosting {usd(cost.hosting)} · Add-ons {usd(cost.addOns)}
        </div>
      </div>
    </section>
  );
}
