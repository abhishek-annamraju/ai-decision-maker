import { answerCard, chooseTier, ctxOf, meters, monthlyCost, newRun, nextCard, recommendedId, verdict } from "@/lib/engine";
import { missionById } from "@/lib/missions";
import type { Run } from "@/lib/types";

/**
 * The example behind the home page's "how it works" video: the RFP mission, played the
 * recommended way with a bid that contains CUI. Everything is computed by the game engine, so the
 * video can never show numbers the game wouldn't.
 */
export const showcaseMission = missionById("rfp")!;

const m = showcaseMission;

/** After the breakdown: every step on its recommended rung. */
export const brokenDown: Run = m.steps.reduce((r, s) => chooseTier(r, s.id, s.ideal), newRun(m));

/** The data card answered: the bid contains CUI. */
export const withCui: Run = answerCard(m, brokenDown, "data", "cui");

/** The whole mission played the recommended way from there. */
export const finished: Run = (() => {
  let r = withCui;
  for (let c = nextCard(m, r); c; c = nextCard(m, r)) r = answerCard(m, r, c.id, recommendedId(c, ctxOf(r))!);
  return r;
})();

export const finishedMeters = meters(m, finished);
export const finishedVerdict = verdict(finishedMeters);
export const finishedCost = monthlyCost(m, finished);
