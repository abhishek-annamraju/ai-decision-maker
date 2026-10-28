# AI Fit Check

**Before we spend on AI, decide where it pays for itself.** Tell Nex an idea and it plans the idea's AI requirements in five simple steps:

1. **Tell your idea.** One sentence, or pick an example (RFP answers, Sales call → CRM, Commission calculation).
2. **Pick the sub-steps.** Nex lists the steps the work goes through. Keep the ones that apply, drop the rest, add any it missed.
3. **Answer a few questions.** Nex writes 6 to 8 multiple-choice questions for this idea, in its own words and units ("How many RFPs and security questionnaires do you answer a month?", not "How many times will this run?"). Each question settles one decision lever: scale, budget, data sensitivity, accuracy, speed and hosting always, plus data location, model choice, build or buy, or one idea-specific question when they would change the plan. Nex pre-selects the most likely answer from domain knowledge; Next keeps it. Every question has "Not sure". Answer cards beside the question start greyed and lock in with their value as you answer, and stay beside the next steps as the plan's inputs.
4. **See where AI fits.** Each sub-step gets the lowest level that does the job (No AI, Automation, Classic ML, Language model, AI agent), a one-line reason, and a flag where a person should check the result. Nex checks the web first if a fact is unclear.
5. **Find the tech stack.** For each step that needs a model: which model or service, where it runs, what to use when, and why; how the steps run together; and the monthly cost against your budget, with the arithmetic one click away.

Reasons are short and plain, details sit behind "how we got this" and "sources", and a finished plan copies as Markdown.

## Nex's agents

Behind Nex, five agents with their own system prompt, effort level and output format:

| Agent | Step | Job | Effort |
|---|---|---|---|
| Splitter (`lib/agents/splitter.ts`) | 2 | Rejects off-topic or harmful ideas and lists 4 to 7 sub-steps (core or optional) | low |
| Questioner (`lib/agents/questioner.ts`) | 3 | Writes the questions for this idea, one lever each, with options in the idea's units, the numbers the cost maths needs (monthly volume, budget ceiling, severity of a mistake), and its pick for each | low |
| Researcher (`lib/agents/researcher.ts`) | 4 and 5 | Searches the web (at most 3 searches, none if nothing needs checking) for current model names, list prices, region availability and rules; replies with short notes and sources | low |
| Planner (`lib/agents/planner.ts`) | 4 | Picks the lowest level for each sub-step from the answers and the research | medium |
| Architect (`lib/agents/architect.ts`) | 5 | Picks the model, hosting and "what when" for each AI step, the glue between steps, and the cost inputs (runs, tokens, prices) | medium |

Every prompt is built by `buildSystemPrompt` (`lib/agents/prompt.ts`) from the same five sections: **Role**, **Guardrails**, **Step by step**, **Input format**, **Output format**. All agents share guardrails on personal data (PII), hallucination, staying in role, prompt injection, safety and output discipline; each adds its own (the Splitter may not mention technology, the Questioner asks multiple choice only and never leads, the Researcher treats web pages as data, the Planner keeps people on decisions they own, the Architect must honour the answers and never invent a model or price).

`lib/agents/run.ts` runs each stage and enforces in code what the prompts say: usable questions only (2 to 4 options, one per lever, a pick that exists), one level per step or the stage fails cleanly, a person checks every AI step when mistakes are serious, the stack covers exactly the AI steps, and every string the agents write is scrubbed for personal details. **The cost is never the model's number:** the Architect supplies runs, tokens and prices, and `lib/flow/cost.ts` does the arithmetic. The model calls are injected, so tests and fixture mode drive the same orchestration as the live model.

- `app/api/nex/route.ts` takes one stage per request (`split`, `ask`, `plan`, `stack`) and streams newline-delimited JSON: sub-step names, questions, levels and models as they are written, and each web search as it happens. Personal details are removed before anything is sent; ideas are limited to 12-400 characters; each visitor gets 32 requests (about 8 ideas) per 10 minutes per server instance.
- Agents run on `claude-opus-5-5` by default, with the server-side refusal fallback enabled. Override with `ANTHROPIC_MODEL`. Research uses the web search tool.
- The journey is kept per browser tab, so going back or refreshing never pays twice; changing sub-steps or answers clears what was planned from them.
- Without `ANTHROPIC_API_KEY` the home page still works and the idea page says live planning is off.

## Environment variables

See `.env.example`. On Vercel, add them under Project Settings → Environment Variables.

| Variable | Needed for | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Tell your idea | Server-only. Set a monthly spend limit on the Anthropic Console as the real cost cap. |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-opus-5-5`. |
| `AI_FIT_CHECK_FAKE_ANALYSIS` | Tests only | `1` runs the agent pipeline against a canned fixture instead of the model, labelled "Test data, not a live plan". Never set in production. |
| `AI_FIT_CHECK_FAKE_DELAY_MS` | Tests only | Pacing of the fixture's streamed chunks (default 350). |

## Home page

One screen: the headline, the idea box with three examples, and a short "how it works" video that plays the five steps (idea, sub-steps, questions, where AI fits, tech stack and cost) and stops on the last frame, with play, pause, replay and a scrubber. Its example is the test fixture's, and its cost is computed by the same code as a real plan (`lib/howVideo.ts`, tested).

**Nex**, the guide from our Entrepreneurial Investigator app (`ai-idea-validator`), says one short line at each step. The look follows that app's warm editorial palette and type. Level colours are checked for colour-blind safety in light and dark mode, and every level also shows its name.

Costs are estimates from list prices, for comparing options, not vendor quotes.

## Stack

Same stack as our other apps (modelled on `ai-tutor`): Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, framer-motion, Zustand, Vitest and ESLint.

## Run it

```bash
npm install
```

```bash
npm run dev
```

## Checks

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run build
```

The browser test plays the five steps at desktop and mobile widths (drops a sub-step, adds one, keeps or changes Nex's picks while the answer cards lock in, plans, finds the stack and checks the cost working) and checks the no-key message. It fails on console errors. It needs Playwright, a fixture-mode server on port 3000 (`AI_FIT_CHECK_FAKE_ANALYSIS=1 npm start -- -p 3000`) and a keyless one on 3001 (`npm start -- -p 3001`):

```bash
npm run e2e
```

## How it is built

- `app/`: routes. `/` is the home page; `/idea?q=…` runs the five steps; `/api/nex` runs one stage.
- `lib/agents/`: the five agents, the shared prompt structure and guardrails, the stage runner, live parsing of half-written output, and a test fixture.
- `lib/flow/`: the decision levers and how answers become facts, request and result schemas, the cost arithmetic, the per-tab session store and the Markdown export. `lib/levels.ts` defines the five levels.
- `components/flow/`: the five steps' screens, the answer cards, the stepper and the live "Nex is working" view. `components/home/`: the hero backdrop and the video. `components/ui/`: shared primitives (`Card`, `Pill`, `Button`, `Stage`, `Icon`). `components/nex/`: Nex.
- `lib/claude.ts` and `lib/pii.ts` follow ai-tutor.
