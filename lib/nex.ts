import type { Fit, Verdict } from "@/lib/engine";
import type { Card, Mission } from "@/lib/types";

/**
 * Nex, the guide (borrowed from ai-idea-validator, where Nex investigates ideas). Every pose has a
 * hand-cut sprite at public/nex/<emotion>.webp. Nex reacts to the moment in one short line; the
 * reasoning itself stays in the reveal panels, so Nex never repeats it.
 */
export const NEX_EMOTIONS = [
  "idle", "listen", "think", "talk", "happy", "idea", "search", "sleep", "sad",
  "star", "confident", "calm", "nerd", "confused", "surprised", "wink", "love",
] as const;

export type NexEmotion = (typeof NEX_EMOTIONS)[number];

export interface NexMoment {
  emotion: NexEmotion;
  line: string;
}

export function nexForBrief(mission: Mission): NexMoment {
  if (mission.ai) {
    return {
      emotion: "nerd",
      line: `I split your idea into ${mission.steps.length} sub-features. Now you pick the level of AI for each, and I’ll show you mine.`,
    };
  }
  return {
    emotion: "listen",
    line: `That’s ${mission.persona.name}’s world today. Let’s see which steps really need AI.`,
  };
}

export function nexForStep(fit: Fit | null): NexMoment {
  switch (fit) {
    case null:
      return { emotion: "think", line: "Pick the lowest rung that still does the job." };
    case "ideal":
      return { emotion: "happy", line: "Spot on. Right tool, right rung." };
    case "acceptable":
      return { emotion: "wink", line: "That works. There’s a slightly better fit, though." };
    case "over":
      return { emotion: "confused", line: "Hmm, that’s more AI than this step needs." };
    case "under":
      return { emotion: "idea", line: "Wait, AI could genuinely help here." };
  }
}

export function nexForSummary(noModel: number, total: number): NexMoment {
  if (noModel >= total - 1) {
    return { emotion: "star", line: "Barely any AI needed. The cheapest model is the one you never run." };
  }
  return {
    emotion: "star",
    line: `Only ${total - noModel} of ${total} steps need a model. That’s money saved before we’ve started.`,
  };
}

/** Before a choice: set the mood for the kind of card. After: react to the trade-off taken. */
export function nexForCard(card: Card, outcome: "recommended" | "tradeoff" | "scene" | null): NexMoment {
  if (outcome === "scene") return { emotion: "nerd", line: "Noted. That changes what’s allowed next." };
  if (outcome === "recommended") return { emotion: "confident", line: "Good call. That’s the one I’d make too." };
  if (outcome === "tradeoff") return { emotion: "calm", line: "A fair trade-off. Look at what it cost." };

  if (card.kind === "scene") return { emotion: "search", line: "Let’s look at what we’re really dealing with." };
  if (card.kind === "curveball") return { emotion: "surprised", line: "Plot twist! Plans just met reality." };
  if (card.kind === "people") return { emotion: "listen", line: "This one is about people, not models." };
  const lever = card.lever.toLowerCase();
  if (lever.includes("quality")) return { emotion: "nerd", line: "Decide how you’ll judge quality before you build." };
  if (lever.includes("geopolitics")) return { emotion: "think", line: "Where data lives matters as much as what the model does." };
  if (lever.includes("cost")) return { emotion: "think", line: "Every cent per call adds up at this volume." };
  return { emotion: "think", line: "Weigh it up. Watch what each option does to the meters." };
}

export function nexForVerdict(level: Verdict["level"], weak: string[]): NexMoment {
  const list = weak.join(" and ");
  if (level === "ready") return { emotion: "star", line: "Balanced and ready to pilot. I’d back this one." };
  if (level === "workable") return { emotion: "calm", line: `Workable. Keep an eye on ${list || "the watch-outs"}.` };
  return { emotion: "sad", line: `Not yet: ${list} needs work. Want to replay it?` };
}
