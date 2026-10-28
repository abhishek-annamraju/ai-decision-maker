import { useEffect, useRef, useState } from 'react';
import { METERS } from '../data/catalog';
import { meterStatus } from '../engine/engine';
import type { MeterId } from '../engine/types';

const STATUS_LABEL = { good: 'Good', watch: 'Watch', bad: 'Problem' } as const;

/** The five meters. Shows a short-lived delta badge whenever a value changes. */
export function Meters({ values }: { values: Record<MeterId, number> }) {
  const prev = useRef(values);
  const [changes, setChanges] = useState<Partial<Record<MeterId, number>>>({});

  useEffect(() => {
    const diff: Partial<Record<MeterId, number>> = {};
    for (const m of METERS) {
      const d = values[m.id] - prev.current[m.id];
      if (d !== 0) diff[m.id] = d;
    }
    prev.current = values;
    if (Object.keys(diff).length === 0) return;
    setChanges(diff);
    const t = setTimeout(() => setChanges({}), 2200);
    return () => clearTimeout(t);
  }, [values]);

  return (
    <section className="meters" aria-label="Meters">
      {METERS.map((m) => {
        const v = values[m.id];
        const status = meterStatus(m.id, v);
        const d = changes[m.id];
        const better = d !== undefined && (m.higherIsBetter ? d > 0 : d < 0);
        return (
          <div key={m.id} className={`meter meter--${status}`} title={m.help}>
            <div className="meter__head">
              <span className="meter__name">{m.name}</span>
              <span className="meter__value">
                {d !== undefined && (
                  <span className={`delta ${better ? 'delta--up' : 'delta--down'}`} aria-hidden="true">
                    {d > 0 ? `+${d}` : d}
                  </span>
                )}
                {v}
              </span>
            </div>
            <div
              className="meter__track"
              role="meter"
              aria-label={`${m.name}${m.higherIsBetter ? '' : ' (lower is better)'}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={v}
              aria-valuetext={`${v}, ${STATUS_LABEL[status]}`}
            >
              <div className="meter__fill" style={{ transform: `scaleX(${v / 100})` }} />
            </div>
            <span className="meter__status">{STATUS_LABEL[status]}</span>
          </div>
        );
      })}
    </section>
  );
}
