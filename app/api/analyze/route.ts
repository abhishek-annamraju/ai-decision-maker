import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { getClaudeClient, hasClaudeKey, IDEA_MODEL, supportsDefaultFallbacks } from "@/lib/claude";
import { FIXTURE_ANALYSIS, FIXTURE_MODEL } from "@/lib/idea/fixture";
import { featureNames } from "@/lib/idea/partial";
import { IDEA_SYSTEM, ideaMessage } from "@/lib/idea/prompt";
import { IDEA_MAX, IDEA_MIN, IdeaAnalysisSchema, type AnalyzeEvent, type IdeaAnalysis } from "@/lib/idea/schema";
import { redactPII } from "@/lib/pii";

// A medium-effort Opus analysis can take a minute; give the function room.
export const maxDuration = 120;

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

export async function POST(request: Request) {
  let body: { idea?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, { type: "error", code: "invalid", message: "Send JSON with an “idea” field." });
  }

  const idea = typeof body.idea === "string" ? body.idea.trim() : "";
  if (idea.length < IDEA_MIN || idea.length > IDEA_MAX) {
    return fail(400, {
      type: "error",
      code: "invalid",
      message: `Describe your idea in ${IDEA_MIN} to ${IDEA_MAX} characters.`,
    });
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
      message: "Live analysis isn’t switched on for this site yet. Try one of the ready-made missions.",
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnalyzeEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        if (fake) {
          for (const [index, s] of FIXTURE_ANALYSIS.subFeatures.entries()) {
            await new Promise((r) => setTimeout(r, 400));
            send({ type: "feature", index, name: s.name });
          }
          send({ type: "done", analysis: FIXTURE_ANALYSIS, model: FIXTURE_MODEL });
          return;
        }

        const model = IDEA_MODEL;
        const claude = getClaudeClient().beta.messages.stream({
          model,
          max_tokens: 16000,
          // On a safety decline, let the API retry on a suitable fallback model inside the same call.
          ...(supportsDefaultFallbacks(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
          output_config: { effort: "medium", format: betaZodOutputFormat(IdeaAnalysisSchema) },
          system: IDEA_SYSTEM,
          // Personal details are scrubbed before anything leaves the app.
          messages: [{ role: "user", content: ideaMessage(redactPII(idea)) }],
        });

        // Stream sub-feature names to the page as Claude writes them.
        let sent = 0;
        claude.on("text", (_delta, snapshot) => {
          const names = featureNames(snapshot);
          for (; sent < names.length; sent++) send({ type: "feature", index: sent, name: names[sent] });
        });

        const final = await claude.finalMessage();
        if (final.stop_reason === "refusal") {
          send({ type: "error", code: "refused", message: "Claude declined to analyse this one. Try describing a business process or tool." });
          return;
        }
        if (final.stop_reason === "max_tokens") {
          send({ type: "error", code: "failed", message: "The analysis ran too long. Try a shorter, more specific idea." });
          return;
        }

        const parsed = IdeaAnalysisSchema.safeParse(final.parsed_output);
        const analysis: IdeaAnalysis | null = parsed.success ? parsed.data : null;
        if (!analysis || (!analysis.offTopic && analysis.subFeatures.length === 0)) {
          send({ type: "error", code: "failed", message: "Claude’s answer didn’t come back in a usable shape. Please try again." });
          return;
        }
        if (analysis.offTopic) {
          send({
            type: "error",
            code: "off_topic",
            message: "That doesn’t read like a business process or tool idea. Try something like “auto-match invoices to purchase orders”.",
          });
          return;
        }
        send({ type: "done", analysis, model: final.model });
      } catch (error) {
        console.error("analyze failed", error);
        if (error instanceof Anthropic.RateLimitError) {
          send({ type: "error", code: "rate_limited", message: "Claude is busy right now. Try again in a minute." });
        } else if (error instanceof Anthropic.AuthenticationError) {
          send({ type: "error", code: "not_configured", message: "The server’s Claude key isn’t valid. Try a ready-made mission for now." });
        } else {
          send({ type: "error", code: "failed", message: "Something went wrong reaching Claude. Please try again." });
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
