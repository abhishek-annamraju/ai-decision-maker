import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { PipelineError, runPipeline, type AgentCall } from "@/lib/agents/pipeline";
import { buildSystemPrompt } from "@/lib/agents/prompt";
import { getClaudeClient, hasClaudeKey, IDEA_MODEL, supportsDefaultFallbacks } from "@/lib/claude";
import { fixtureCaller } from "@/lib/idea/fixture";
import { IDEA_MAX, IDEA_MIN, type AnalyzeEvent } from "@/lib/idea/schema";
import { redactPII } from "@/lib/pii";

// Four agents run in sequence; give the function room.
export const maxDuration = 300;

// Per-visitor rate limit. In memory, so it is per server instance: a guard against accidental loops and
// casual abuse, not a billing control. Set a spend limit on the Anthropic Console as the real cap.
const WINDOW_MS = 10 * 60_000;
const LIMIT = 8;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

const fail = (status: number, event: Extract<AnalyzeEvent, { type: "error" }>) => Response.json(event, { status });

/** Calls Claude for one agent: its own system prompt, effort and structured-output schema. */
const claudeCaller: AgentCall = async (spec, user, onText) => {
  const model = IDEA_MODEL;
  const stream = getClaudeClient().beta.messages.stream({
    model,
    max_tokens: 16000,
    // On a safety decline, let the API retry on a suitable fallback model inside the same call.
    ...(supportsDefaultFallbacks(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    output_config: { effort: spec.effort, format: betaZodOutputFormat(spec.schema) },
    system: buildSystemPrompt(spec),
    messages: [{ role: "user", content: user }],
  });
  if (onText) stream.on("text", (_delta, snapshot) => onText(snapshot));
  const final = await stream.finalMessage();
  if (final.stop_reason === "refusal") throw new PipelineError("refused", "Nex can’t plan this one. Try describing a business process or tool.");
  if (final.stop_reason === "max_tokens") throw new PipelineError("failed", "The plan ran too long. Try a shorter, more specific idea.");
  const parsed = spec.schema.safeParse(final.parsed_output);
  return { output: parsed.success ? parsed.data : null, model: final.model };
};

export async function POST(request: Request) {
  let body: { idea?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, { type: "error", code: "invalid", message: "Send JSON with an “idea” field." });
  }

  const idea = typeof body.idea === "string" ? body.idea.trim() : "";
  if (idea.length < IDEA_MIN || idea.length > IDEA_MAX) {
    return fail(400, { type: "error", code: "invalid", message: `Describe your idea in ${IDEA_MIN} to ${IDEA_MAX} characters.` });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return fail(429, { type: "error", code: "rate_limited", message: "That’s a lot of ideas in a short time. Try again in a few minutes." });
  }

  const fake = process.env.AI_FIT_CHECK_FAKE_ANALYSIS === "1";
  if (!fake && !hasClaudeKey()) {
    return fail(503, {
      type: "error",
      code: "not_configured",
      message: "Nex’s live planning isn’t switched on for this site yet. Try one of the ready-made missions.",
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalyzeEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        // Personal details are scrubbed before anything leaves the app; agents scrub their outputs too.
        const caller = fake ? fixtureCaller(Number(process.env.AI_FIT_CHECK_FAKE_DELAY_MS ?? 350)) : claudeCaller;
        const { analysis, model } = await runPipeline(redactPII(idea), caller, send);
        send({ type: "done", analysis, model });
      } catch (error) {
        if (error instanceof PipelineError) {
          send({ type: "error", code: error.code, message: error.message });
        } else {
          console.error("analyze failed", error);
          if (error instanceof Anthropic.RateLimitError) {
            send({ type: "error", code: "rate_limited", message: "Nex is busy right now. Try again in a minute." });
          } else if (error instanceof Anthropic.AuthenticationError) {
            send({ type: "error", code: "not_configured", message: "Nex’s live planning isn’t set up correctly. Try a ready-made mission for now." });
          } else {
            send({ type: "error", code: "failed", message: "Something went wrong while Nex was planning. Please try again." });
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
