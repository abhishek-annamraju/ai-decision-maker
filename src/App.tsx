import { useEffect, useState } from 'react';
import { BuildPanel } from './components/BuildPanel';
import { Breakdown } from './components/Breakdown';
import { Brief } from './components/Brief';
import { CardStage } from './components/CardStage';
import { Debrief } from './components/Debrief';
import { Home } from './components/Home';
import { Meters } from './components/Meters';
import { missionById } from './data/missions';
import { answerCard, chooseTier, meters, newRun, verdict, type Verdict } from './engine/engine';
import type { MeterId, Phase, Run, TierId } from './engine/types';

const STORAGE_KEY = 'ai-fit:results:v1';

interface Saved {
  level: Verdict['level'];
  meters: Record<MeterId, number>;
}

// Results are a per-viewer convenience; the game works fine without storage.
function loadResults(): Record<string, Saved> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveResults(results: Record<string, Saved>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
  } catch {
    /* storage unavailable: ignore */
  }
}

const PHASES: { id: Phase; label: string }[] = [
  { id: 'brief', label: 'Brief' },
  { id: 'breakdown', label: 'Break it down' },
  { id: 'cards', label: 'Decisions' },
  { id: 'debrief', label: 'Debrief' },
];

export default function App() {
  const [run, setRun] = useState<Run | null>(null);
  const [results, setResults] = useState<Record<string, Saved>>(loadResults);
  const [previous, setPrevious] = useState<Record<MeterId, number> | null>(null);
  const mission = run ? missionById(run.missionId)! : null;

  // New screen or step: start at the top so the primary action is in view.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [run?.missionId, run?.phase, run?.stepIndex, run?.answers.length]);

  const start = (missionId: string, phase: Phase = 'brief') => {
    setRun({ ...newRun(missionById(missionId)!), phase });
    setPrevious(null);
  };

  const finish = () => {
    if (!run || !mission) return;
    const m = meters(mission, run);
    setPrevious(results[mission.id]?.meters ?? null);
    const next = { ...results, [mission.id]: { level: verdict(m).level, meters: m } };
    setResults(next);
    saveResults(next);
    setRun({ ...run, phase: 'debrief' });
  };

  if (!run || !mission) {
    return (
      <Shell>
        <Home results={Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.level]))} onPick={start} />
      </Shell>
    );
  }

  const phaseIndex = PHASES.findIndex((p) => p.id === run.phase);
  const values = meters(mission, run);

  return (
    <Shell onHome={() => setRun(null)}>
      <nav className="journey" aria-label="Mission progress">
        <ol>
          {PHASES.map((p, i) => (
            <li
              key={p.id}
              className={i < phaseIndex ? 'is-done' : i === phaseIndex ? 'is-current' : ''}
              aria-current={i === phaseIndex ? 'step' : undefined}
            >
              <span className="journey__dot" aria-hidden="true">
                {i < phaseIndex ? '✓' : i + 1}
              </span>
              <span className="journey__label">{p.label}</span>
            </li>
          ))}
        </ol>
      </nav>

      <div className={`game${run.phase === 'debrief' ? ' game--debrief' : ''}`}>
        <main className="game__stage">
          {run.phase === 'brief' && <Brief mission={mission} onStart={() => setRun({ ...run, phase: 'breakdown' })} />}
          {run.phase === 'breakdown' && (
            <Breakdown
              mission={mission}
              run={run}
              onChoose={(stepId: string, tier: TierId) => setRun(chooseTier(run, stepId, tier))}
              onNext={() =>
                setRun(
                  run.stepIndex >= mission.steps.length
                    ? { ...run, phase: 'cards' }
                    : { ...run, stepIndex: run.stepIndex + 1 },
                )
              }
            />
          )}
          {run.phase === 'cards' && (
            <CardStage
              mission={mission}
              run={run}
              onAnswer={(cardId, optionId) => setRun(answerCard(mission, run, cardId, optionId))}
              onFinish={finish}
            />
          )}
          {run.phase === 'debrief' && (
            <Debrief
              mission={mission}
              run={run}
              previous={previous}
              onReplay={() => start(mission.id, 'breakdown')}
              onHome={() => setRun(null)}
            />
          )}
        </main>
        {run.phase !== 'debrief' && (
          <>
            <aside className="game__meters" aria-label="Scoreboard">
              <Meters values={values} />
            </aside>
            <aside className="game__build">
              <BuildPanel mission={mission} run={run} />
            </aside>
          </>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, onHome }: { children: React.ReactNode; onHome?: () => void }) {
  return (
    <div className="shell">
      <header className="topbar">
        <span className="brand">
          <span className="brand__mark" aria-hidden="true" />
          AI Fit
        </span>
        {onHome && (
          <button className="btn btn--ghost btn--small" onClick={onHome}>
            All missions
          </button>
        )}
      </header>
      {children}
    </div>
  );
}
