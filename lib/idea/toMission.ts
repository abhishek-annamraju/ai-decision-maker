import { genericCards } from "@/lib/missions/generic";
import type { IdeaAnalysis } from "@/lib/idea/schema";
import type { Mission, Step, TierId } from "@/lib/types";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** A short stable id for an idea, so results and the session cache key on the text. */
export function ideaId(idea: string): string {
  let h = 0;
  for (let i = 0; i < idea.length; i++) h = (h * 31 + idea.charCodeAt(i)) | 0;
  return `idea-${(h >>> 0).toString(36)}`;
}

/**
 * Turns the agents' analysis into a playable mission: its sub-features become the breakdown steps (with
 * the planner agent's rung as the recommendation) and the generic lever deck supplies the cards. Every number is
 * clamped and every string trimmed, so an odd answer can't break the game or the layout.
 */
export function analysisToMission(analysis: IdeaAnalysis, idea: string, model: string): Mission {
  const subs = analysis.subFeatures.slice(0, 6);
  const per = Math.round(40 / Math.max(subs.length, 1));
  const budgetMonthly = Math.round(clamp(analysis.budgetMonthly, 50, 50_000));

  const steps: Step[] = subs.map((s, i) => {
    // A step a person must own stays with a person, whatever the model said.
    const ideal: TierId = s.humanGate ? "none" : s.level;
    return {
      id: `s${i + 1}`,
      name: cut(s.name, 60),
      detail: cut(s.detail, 140),
      ideal,
      acceptable: [...new Set(s.acceptable)].filter((t) => t !== ideal),
      deterministic: s.deterministic,
      humanGate: s.humanGate,
      callsPerUnit: clamp(s.callsPerTask, 0.1, 200),
      value: per,
      why: cut(s.why, 300),
    };
  });

  return {
    id: ideaId(idea),
    title: cut(analysis.title, 60),
    tagline: cut(analysis.summary, 160),
    team: cut(analysis.team, 40),
    persona: { name: "You", role: "Idea owner", quote: cut(idea, 200) },
    today: analysis.today.slice(0, 3).map((t) => cut(t, 120)),
    volume: { amount: Math.round(clamp(analysis.volume.amount, 1, 10_000_000)), unit: cut(analysis.volume.unit, 40) },
    budgetMonthly,
    start: { risk: 40, speed: 55, trust: 45, value: 25 },
    steps,
    cards: genericCards({ budgetMonthly }),
    lesson: cut(analysis.lesson, 240),
    initialFlags: { sensitivity: analysis.dataSensitivity },
    ai: {
      model,
      recommendation: cut(analysis.recommendation, 500),
      watchOuts: (analysis.watchOuts ?? []).slice(0, 3).map((w) => cut(w, 200)),
      dataSensitivity: analysis.dataSensitivity,
    },
  };
}
