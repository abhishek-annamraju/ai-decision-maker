import { costPer1000 } from "@/lib/catalog";
import { answerCard, chooseTier, ctxOf, lockReason, meters, monthlyCost, newRun, nextCard, recommendedId, verdict } from "@/lib/engine";
import { missionById } from "@/lib/missions";
import type { Run } from "@/lib/types";

/**
 * The example behind the home page's "how it works" carousel: the RFP mission, played the
 * recommended way with a bid that contains CUI. Everything is computed by the game engine, so the
 * carousel can never show numbers the game wouldn't.
 */
export const showcaseMission = missionById("rfp")!;

const m = showcaseMission;

/** After the breakdown: every step on its recommended rung. */
export const brokenDown: Run = m.steps.reduce((r, s) => chooseTier(r, s.id, s.ideal), newRun(m));

/** The data card answered: the bid contains CUI. */
export const withCui: Run = answerCard(m, brokenDown, "data", "cui");

export const hostingCard = m.cards.find((c) => c.id === "env")!;

/** One lever pulled: the recommended hosting for CUI. */
export const hostingChoice = (() => {
  const option = hostingCard.options.find((o) => o.id === recommendedId(hostingCard, ctxOf(withCui)))!;
  const after = answerCard(m, withCui, hostingCard.id, option.id);
  return {
    option,
    locked: hostingCard.options
      .map((o) => ({ option: o, reason: lockReason(o, ctxOf(withCui)) }))
      .filter((x) => x.reason),
    before: meters(m, withCui),
    after: meters(m, after),
    costBefore: monthlyCost(m, withCui).total,
    costAfter: monthlyCost(m, after).total,
  };
})();

/** The whole mission played the recommended way from there. */
export const finished: Run = (() => {
  let r = withCui;
  for (let c = nextCard(m, r); c; c = nextCard(m, r)) r = answerCard(m, r, c.id, recommendedId(c, ctxOf(r))!);
  return r;
})();

export const finishedMeters = meters(m, finished);
export const finishedVerdict = verdict(finishedMeters);
export const finishedCost = monthlyCost(m, finished);

/** How many times more an agent costs than an automation workflow, per task. */
export const agentVsAutomation = Math.round(costPer1000("agent") / costPer1000("automation"));
