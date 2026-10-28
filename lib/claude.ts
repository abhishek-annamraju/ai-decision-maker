import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** Lazily constructed so a missing API key only errors when a route actually needs it (same as ai-tutor). */
export function getClaudeClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not configured on the server.");
    client = new Anthropic({ apiKey });
  }
  return client;
}

export const hasClaudeKey = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** Claude Opus 5.5 by default: judging where AI fits is the whole product. Override with ANTHROPIC_MODEL. */
export const IDEA_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

/** Models that accept the server-side refusal fallback chain ("default" routing). */
export const supportsDefaultFallbacks = (model: string) =>
  ["claude-opus-5-5", "claude-opus-5", "claude-fable-5-1"].includes(model);
