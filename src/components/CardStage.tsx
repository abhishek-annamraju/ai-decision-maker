import { useState } from 'react';
import {
  ctxOf,
  lockReason,
  nextCard,
  optionInsight,
  recommendedId,
  remainingCards,
} from '../engine/engine';
import type { CardKind, Ctx, Mission, Run } from '../engine/types';

interface Props {
  mission: Mission;
  run: Run;
  onAnswer: (cardId: string, optionId: string) => void;
  onFinish: () => void;
}

const KIND_LABEL: Record<CardKind, string> = {
  scene: 'Set the scene',
  decision: 'Decision',
  curveball: 'Curveball',
  people: 'People',
};

interface Reveal {
  cardId: string;
  optionId: string;
  /** Context the choice was made in, so locks and advice reflect that moment. */
  ctx: Ctx;
}

export function CardStage({ mission, run, onAnswer, onFinish }: Props) {
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const card = reveal ? mission.cards.find((c) => c.id === reveal.cardId)! : nextCard(mission, run);
  const answered = run.answers.length;

  if (!card) {
    return (
      <div className="stage">
        <p className="eyebrow">Decisions · complete</p>
        <h2 className="stage__title">Every lever is set.</h2>
        <p className="lead">Time to see how the build holds up.</p>
        <div className="actions">
          <button className="btn btn--primary" onClick={onFinish} autoFocus>
            See the debrief
          </button>
        </div>
      </div>
    );
  }

  const ctx = reveal?.ctx ?? ctxOf(run);
  const recId = recommendedId(card, ctx);
  const position = reveal ? answered : answered + 1;
  const total = answered + remainingCards(mission, run);
  const chosen = reveal ? card.options.find((o) => o.id === reveal.optionId)! : null;

  const choose = (optionId: string) => {
    setReveal({ cardId: card.id, optionId, ctx: ctxOf(run) });
    onAnswer(card.id, optionId);
  };

  const next = () => {
    setReveal(null);
    if (!nextCard(mission, run)) onFinish();
  };

  return (
    <div className={`stage card card--${card.kind}`} key={card.id}>
      <p className="eyebrow">
        <span className={`kind kind--${card.kind}`}>{KIND_LABEL[card.kind]}</span>
        <span className="lever">{card.lever}</span>
        <span className="progress-text">
          Card {position} of {Math.max(total, position)}
        </span>
      </p>
      <h2 className="stage__title">{card.title}</h2>
      <p className="lead">{card.body}</p>

      <div className="options" role="group" aria-label="Your options">
        {card.options.map((o) => {
          const locked = lockReason(o, ctx);
          const isChosen = chosen?.id === o.id;
          const isRec = !!reveal && recId === o.id;
          return (
            <button
              key={o.id}
              type="button"
              className={`option${isChosen ? ' is-chosen' : ''}${isRec ? ' is-rec' : ''}${locked ? ' is-locked' : ''}`}
              disabled={!!locked || !!reveal}
              aria-pressed={isChosen}
              onClick={() => choose(o.id)}
            >
              <span className="option__label">{o.label}</span>
              {o.detail && <span className="option__detail">{o.detail}</span>}
              {locked && (
                <span className="option__lock">
                  <span aria-hidden="true">🔒 </span>
                  {locked}
                </span>
              )}
              {isRec && <span className="option__badge">{isChosen ? 'Recommended: your pick' : 'Recommended'}</span>}
            </button>
          );
        })}
      </div>

      {chosen && (
        <div
          className={`reveal ${!recId || recId === chosen.id ? 'reveal--good' : 'reveal--nudge'}`}
          role="status"
        >
          <p className="reveal__title">
            {!recId ? 'Scene set.' : recId === chosen.id ? 'Strong call.' : 'Trade-off taken.'}
          </p>
          <p>{optionInsight(chosen, ctx)}</p>
          {recId && recId !== chosen.id && (
            <p className="reveal__alt">
              Recommended here: “{card.options.find((o) => o.id === recId)!.label}”
            </p>
          )}
          <div className="actions">
            <button className="btn btn--primary" onClick={next} autoFocus>
              {nextCard(mission, run) ? 'Next card' : 'Finish'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
