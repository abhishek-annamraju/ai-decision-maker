import { FACTORS, FACTOR_GROUPS, LEVER_IDS, LEVER_NAMES, type Fact, type FactorGroup, type LeverId } from "@/lib/flow/questions";
import type { FactorRating, PlanResult } from "@/lib/flow/schema";

const MAX_RATINGS = 12;

/** The ratings as lines for an agent: "Data sensitivity (weight 3, from answers): note". */
export const ratingLines = (ratings: FactorRating[]) =>
  ratings.map((r) => `${LEVER_NAMES[r.lever]} (weight ${r.weight}, ${r.from === "answers" ? "from answers" : "inferred"}): ${r.note}`);

/**
 * Keeps the planner's ratings honest: one per factor, weights 1 to 3, and "from answers" only for the
 * factors the user actually answered (the rest are Nex's inference, whatever the model wrote).
 */
export function cleanRatings(ratings: { lever: LeverId; weight: number; from: string; note: string }[], facts: Fact[]): FactorRating[] {
  const answered = new Set(facts.filter((f) => f.answer && f.answer !== "Not sure").map((f) => f.lever));
  const seen = new Set<LeverId>();
  return ratings
    .filter((r) => r.lever !== "other" && LEVER_IDS.includes(r.lever) && !seen.has(r.lever) && seen.add(r.lever))
    .map((r) => ({
      lever: r.lever,
      weight: Math.min(3, Math.max(1, Math.round(Number.isFinite(r.weight) ? r.weight : 1))) as 1 | 2 | 3,
      from: answered.has(r.lever) ? ("answers" as const) : ("inferred" as const),
      note: r.note.trim(),
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_RATINGS);
}

/** One factor as the report's treemap shows it: how much it shaped the plan, and where. */
export interface FactorTile {
  lever: LeverId;
  name: string;
  group: FactorGroup;
  weight: 1 | 2 | 3;
  from: "answers" | "inferred";
  note: string;
  /** Sub-step indexes whose level it helped settle. */
  steps: number[];
  /** The step-level tags it appeared as, e.g. "Confidential data". */
  labels: string[];
  /** Tile area: the rating counts double, plus one per step it settled. */
  value: number;
}

/**
 * The factors behind a plan, for the treemap: every rated factor, plus any a step cited without a
 * rating, plus "the work itself" for what the steps need regardless of the answers. The sizes come from
 * Nex's ratings and the steps each factor settled, so they show judgment, not a measurement.
 */
export function factorTiles(plan: Pick<PlanResult, "steps" | "factors">): FactorTile[] {
  const cited = new Map<LeverId, { steps: Set<number>; labels: Set<string>; fromAnswers: boolean }>();
  plan.steps.forEach((s, i) =>
    s.factors.forEach((f) => {
      const c = cited.get(f.lever) ?? { steps: new Set(), labels: new Set(), fromAnswers: false };
      c.steps.add(i);
      c.labels.add(f.label);
      c.fromAnswers ||= f.from === "answers";
      cited.set(f.lever, c);
    })
  );

  const tiles: FactorTile[] = plan.factors.map((r) => {
    const c = cited.get(r.lever);
    return { ...r, name: FACTORS[r.lever].name, group: FACTORS[r.lever].group, steps: [...(c?.steps ?? [])], labels: [...(c?.labels ?? [])], value: 0 };
  });
  for (const [lever, c] of cited) {
    if (tiles.some((t) => t.lever === lever)) continue;
    const work = lever === "other";
    tiles.push({
      lever,
      name: FACTORS[lever].name,
      group: FACTORS[lever].group,
      weight: work ? (c.steps.size >= 3 ? 3 : 2) : 1,
      from: c.fromAnswers ? "answers" : "inferred",
      note: work ? "What the steps themselves need, whatever the answers." : "",
      steps: [...c.steps],
      labels: [...c.labels],
      value: 0,
    });
  }
  for (const t of tiles) t.value = t.weight * 2 + t.steps.length;
  return tiles.sort((a, b) => b.value - a.value);
}

/** The tiles in groups, biggest group first, for a nested treemap. */
export function groupTiles(tiles: FactorTile[]): { group: FactorGroup; tiles: FactorTile[]; value: number }[] {
  return FACTOR_GROUPS.map((group) => {
    const own = tiles.filter((t) => t.group === group);
    return { group, tiles: own, value: own.reduce((n, t) => n + t.value, 0) };
  })
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value);
}
