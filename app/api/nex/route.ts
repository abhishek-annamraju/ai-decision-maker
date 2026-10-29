import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlock, BetaMessageContentParam, BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { fixtureCallers } from "@/lib/agents/fixture";
import { buildSystemPrompt } from "@/lib/agents/prompt";
import { MAX_SEARCHES } from "@/lib/agents/researcher";
import { AgentError, runStage, type Callers } from "@/lib/agents/run";
import { getClaudeClient, hasClaudeKey, IDEA_MODEL, supportsDefaultFallbacks } from "@/lib/claude";
import { IDEA_MAX, IDEA_MIN, NexRequestSchema, type NexEvent, type NexRequest, type Source, type SplitResult } from "@/lib/flow/schema";
import { redactPII } from "@/lib/pii";
import { store, visitorFrom } from "@/lib/visits/store";
import { ideaKey } from "@/lib/visits/view";

// A stage runs one or two agents, and research can search the web; give the function room.
export const maxDuration = 300;

// Per-visitor rate limit. In memory, so it is per server instance: a guard against accidental loops and
// casual abuse, not a billing control. Set a spend limit on the Anthropic Console as the real cap.
// One idea end to end is four requests (split, ask, plan, stack); Ask Nex chats have their own bucket.
const WINDOW_MS = 10 * 60_000;
const LIMITS = { plan: 32, chat: 40 };
const hits = new Map<string, number[]>();

function rateLimited(ip: string, bucket: keyof typeof LIMITS): boolean {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMITS[bucket]) return true;
  hits.set(key, [...recent, now]);
  return false;
}

const fail = (status: number, event: Extract<NexEvent, { type: "error" }>) => Response.json(event, { status });

// On a safety decline, let the API retry on a suitable fallback model inside the same call.
const fallbacks = (model: string) =>
  supportsDefaultFallbacks(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {};

const checkStop = (stop: string | null) => {
  if (stop === "refusal") throw new AgentError("refused", "Nex can’t plan this one. Try describing a business process or tool.");
  if (stop === "max_tokens") throw new AgentError("failed", "The answer ran too long. Try a shorter, more specific idea.");
};

/** Pages the research found: from search result blocks, plus any URL the notes cite. */
function sourcesOf(content: BetaContentBlock[], notes: string): Source[] {
  const found: Source[] = [];
  for (const block of content) {
    if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
      for (const r of block.content) found.push({ title: r.title, url: r.url });
    }
  }
  for (const m of notes.matchAll(/https:\/\/[^\s)\]>"]+/g)) {
    const url = m[0].replace(/[.,;]+$/, "");
    found.push({ title: new URL(url).hostname.replace(/^www\./, ""), url });
  }
  // Pages the notes cite come first: those are the ones the plan actually leans on.
  const cited = found.filter((s) => notes.includes(s.url));
  return [...cited, ...found.filter((s) => !notes.includes(s.url))];
}

const claudeCallers: Callers = {
  /** One agent, one call: its own system prompt, effort and structured-output schema (Ask Nex passes a conversation). */
  async structured(spec, user, onText) {
    const model = IDEA_MODEL;
    const stream = getClaudeClient().beta.messages.stream({
      model,
      max_tokens: 16000,
      ...fallbacks(model),
      output_config: { effort: spec.effort, format: betaZodOutputFormat(spec.schema!) },
      system: buildSystemPrompt(spec),
      messages: typeof user === "string" ? [{ role: "user", content: user }] : user,
    });
    if (onText) stream.on("text", (_delta, snapshot) => onText(snapshot));
    const final = await stream.finalMessage();
    checkStop(final.stop_reason);
    const parsed = spec.schema!.safeParse(final.parsed_output);
    return { output: parsed.success ? parsed.data : null, model: final.model };
  },

  /** The researcher: plain text notes, with a few web searches if it decides it needs them. */
  async research(spec, user, onSearch) {
    const messages: BetaMessageParam[] = [{ role: "user", content: user }];
    const content: BetaContentBlock[] = [];
    // A long server-side search turn can pause; send it back to let the server carry on.
    for (let turn = 0; turn < 3; turn++) {
      const stream = getClaudeClient().beta.messages.stream({
        model: IDEA_MODEL,
        max_tokens: 8000,
        ...fallbacks(IDEA_MODEL),
        output_config: { effort: spec.effort },
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: MAX_SEARCHES }],
        system: buildSystemPrompt(spec),
        messages,
      });
      stream.on("contentBlock", (block) => {
        if (block.type === "server_tool_use" && block.name === "web_search" && typeof block.input.query === "string") {
          onSearch(block.input.query);
        }
      });
      const final = await stream.finalMessage();
      content.push(...final.content);
      if (final.stop_reason !== "pause_turn") {
        checkStop(final.stop_reason);
        break;
      }
      messages.push({ role: "assistant", content: final.content as BetaMessageContentParam });
    }
    const notes = content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    return { notes: notes || "No research needed.", sources: sourcesOf(content, notes) };
  },
};

/** Notes how far an idea got, for /admin. Personal details are removed first; it never fails the request. */
function noteIdea(request: Request, req: NexRequest, ok: boolean, code: string | null, title?: string) {
  const idea = redactPII(req.idea).slice(0, IDEA_MAX);
  store()
    .addIdea({ ip: visitorFrom(request.headers).ip, key: ideaKey(idea), idea, title: (title ?? ("title" in req ? req.title : "")).slice(0, 80), stage: req.stage, ok, code })
    .catch((e) => console.error("idea not recorded:", (e as Error).message));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, { type: "error", code: "invalid", message: "Send JSON." });
  }

  const parsed = NexRequestSchema.safeParse(body);
  if (!parsed.success) {
    const ideaIssue = parsed.error.issues.some((i) => i.path[0] === "idea");
    return fail(400, {
      type: "error",
      code: "invalid",
      message: ideaIssue ? `Describe your idea in ${IDEA_MIN} to ${IDEA_MAX} characters.` : "Something in that request wasn’t valid. Please start again.",
    });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip, parsed.data.stage === "chat" ? "chat" : "plan")) {
    return fail(429, { type: "error", code: "rate_limited", message: "That’s a lot of planning in a short time. Try again in a few minutes." });
  }

  const fake = process.env.AI_FIT_CHECK_FAKE_ANALYSIS === "1";
  if (!fake && !hasClaudeKey()) {
    return fail(503, {
      type: "error",
      code: "not_configured",
      message: "Nex’s live planning isn’t switched on for this site yet. Add an API key on the server to try it.",
    });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: NexEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        const callers = fake ? fixtureCallers(Number(process.env.AI_FIT_CHECK_FAKE_DELAY_MS ?? 350)) : claudeCallers;
        const { result, model } = await runStage(parsed.data, callers, send);
        send({ type: "done", result, model });
        noteIdea(request, parsed.data, true, null, parsed.data.stage === "split" ? (result as SplitResult).title : undefined);
      } catch (error) {
        noteIdea(request, parsed.data, false, error instanceof AgentError ? error.code : "failed");
        if (error instanceof AgentError) {
          send({ type: "error", code: error.code, message: error.message });
        } else {
          console.error("nex failed", error);
          if (error instanceof Anthropic.RateLimitError) {
            send({ type: "error", code: "rate_limited", message: "Nex is busy right now. Try again in a minute." });
          } else if (error instanceof Anthropic.AuthenticationError) {
            send({ type: "error", code: "not_configured", message: "Nex’s live planning isn’t set up correctly on this site." });
          } else {
            send({ type: "error", code: "failed", message: "Something went wrong while Nex was working. Please try again." });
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
