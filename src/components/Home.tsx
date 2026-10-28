import { METERS, TIERS } from '../data/catalog';
import { MISSIONS } from '../data/missions';
import type { Verdict } from '../engine/engine';

interface Props {
  results: Record<string, Verdict['level']>;
  onPick: (missionId: string) => void;
}

const RESULT_LABEL = { ready: 'Ready to pilot', workable: 'Workable', rework: 'Needs rework' } as const;

export function Home({ results, onPick }: Props) {
  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">AI Fit</p>
        <h1>Before we spend on AI, decide where it pays for itself.</h1>
        <p className="lead">
          Pick an internal idea. Break it into steps, place each one on the AI ladder, then steer the build through data
          rules, cost, vendors, geopolitics and people. Sometimes the best answer is no AI.
        </p>
      </section>

      <section aria-labelledby="ladder-title" className="explain">
        <h2 id="ladder-title" className="section-title">
          The ladder: climb only as high as you must
        </h2>
        <ol className="ladder-explain">
          {TIERS.map((t, i) => (
            <li key={t.id} data-tier={t.id}>
              <span className="ladder-explain__n">{i + 1}</span>
              <span>
                <strong>{t.name}</strong>
                <span className="muted"> {t.example}</span>
              </span>
            </li>
          ))}
        </ol>
        <h2 className="section-title">Five meters, no perfect score</h2>
        <ul className="meter-explain">
          {METERS.map((m) => (
            <li key={m.id}>
              <strong>{m.name}</strong> <span className="muted">{m.help}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="missions-title">
        <h2 id="missions-title" className="section-title">
          Missions
        </h2>
        <ul className="missions">
          {MISSIONS.map((m, i) => (
            <li key={m.id}>
              <button className="mission" onClick={() => onPick(m.id)}>
                <span className="mission__n">Mission {i + 1}</span>
                <span className="mission__title">{m.title}</span>
                <span className="mission__tagline">{m.tagline}</span>
                <span className="mission__meta">
                  {m.team}
                  {results[m.id] && (
                    <span className={`pill pill--${results[m.id]}`}>{RESULT_LABEL[results[m.id]]}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className="footnote">
        Fictional company and synthetic data. Costs are illustrative estimates for comparing options, not vendor quotes.
      </p>
    </div>
  );
}
