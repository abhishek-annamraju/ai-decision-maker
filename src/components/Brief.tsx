import type { Mission } from '../engine/types';

export function Brief({ mission, onStart }: { mission: Mission; onStart: () => void }) {
  return (
    <div className="stage">
      <p className="eyebrow">Mission brief · {mission.team}</p>
      <h2 className="stage__title">{mission.title}</h2>
      <p className="lead">{mission.tagline}</p>

      <figure className="persona">
        <blockquote>“{mission.persona.quote}”</blockquote>
        <figcaption>
          {mission.persona.name}, {mission.persona.role}
        </figcaption>
      </figure>

      <h3 className="section-title">Today</h3>
      <ul className="facts">
        {mission.today.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>

      <dl className="brief-stats">
        <div>
          <dt>Volume</dt>
          <dd>
            {mission.volume.amount.toLocaleString('en-US')} {mission.volume.unit}
          </dd>
        </div>
        <div>
          <dt>Running budget</dt>
          <dd>${mission.budgetMonthly.toLocaleString('en-US')} / month</dd>
        </div>
      </dl>

      <p className="hint">
        First, break the idea into steps and place each on the AI ladder. Then the real world pushes back: data
        rules, cost, vendors, geopolitics and people. Watch the meters; there is no perfect build, only a balanced one.
      </p>

      <div className="actions">
        <button className="btn btn--primary" onClick={onStart} autoFocus>
          Break it down
        </button>
      </div>
    </div>
  );
}
