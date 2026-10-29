# AI Fit Check

**Before we spend on AI, decide where it pays for itself.** Tell Nex an idea and it plans the idea's AI requirements in six simple steps:

1. **Tell your idea.** One sentence, or pick an example (RFP answers, Sales call → CRM, Commission calculation).
2. **Pick the sub-steps.** Nex lists the steps the work goes through as a grid of cards, each with an icon. Keep the ones that apply, drop the rest, add any it missed.
3. **Answer a few questions.** Nex writes 6 to 8 multiple-choice questions for this idea, in its own words and units ("How many RFPs and security questionnaires do you answer a month?", not "How many times will this run?"). Where several answers can apply (the kinds of data involved, the clouds in use), the question takes several. Each question settles one decision lever: scale, budget, data sensitivity, accuracy, speed and hosting always, plus data location, model choice, build or buy, or one idea-specific question when they would change the plan. Nex pre-selects the most likely answer (or answers) from domain knowledge; Next keeps it. Every question has "Not sure". Options are large cards with a small picture (stacks that grow with the amount for volume, budget and cost of a mistake). The answer list in the summary starts greyed and locks in each value as you answer.
4. **See where AI fits.** A grid of cards, one per sub-step, each with its level as a large badge (No AI, Automation, Classic ML, Language model, AI agent) an example of what the step produces, and the decision factors that settled it as tags (from your answers, like "Lost bids are costly", or from the work itself, like "Free-text writing"). Opening a card shows why, and the top options: Nex's recommended level plus up to two others with their trade-offs, one click to switch. Nex checks the web first if a fact is unclear.
5. **Find the tech stack.** The same grid: every sub-step, AI or not, led by the tool or model in use and its monthly cost. Opening a card shows the top three options (Nex's recommendation marked) with their costs, the chosen one's "why" and "when", and the cost worked out (amounts under a cent show as "< $0.01", never "$0.00"). Then how the steps run together, and the total against your budget.
6. **Generate the report.** Nex's plan against the hasty "AI everywhere" approach for the same steps: running cost per month and per year (computed by the app from each step's chosen option and an "AI everywhere" option the architect supplies), a step-by-step cost table, a comparison on build effort, maintenance, risk, data and compliance, people and oversight and vendor lock-in, the risks of AI everywhere and next steps. It copies as Markdown or prints to PDF.

While Nex works, a loader says what it is doing ("Checking the facts on the web", "Choosing a level for each step (2 of 5)"), fills as results land and shows a spinner on each step still in progress.

Every card has **Ask Nex**: a short chat about that card ("Why this level?", "Switch to another provider"). Nex answers in a few plain sentences and, when asked for something different, proposes one concrete change (another level on the plan, another tool with its cost inputs on the stack) that the user applies with one click; changed cards are marked. A summary panel beside every step shows how the plan has evolved, in the agents' own words: Nex's read of what the idea is about, what the answers add up to, the plan's summary and the stack's, alongside the sub-steps kept, the levels and the monthly cost. Each part fills in as its step is done and is a shortcut back to it. The planning pages use the full width of the screen. Progress through the five steps is shown once, by the stepper at the top. The home page's photo sits behind every page. The interface is always light.

Reasons are short and plain, details sit behind "how we got this" and "sources", and a finished plan copies as Markdown.

## Nex's agents

Behind Nex, seven agents with their own system prompt, effort level and output format:

| Agent | Step | Job | Effort |
|---|---|---|---|
| Splitter (`lib/agents/splitter.ts`) | 2 | Rejects off-topic or harmful ideas, says what the idea is about, and lists 4 to 7 sub-steps (core or optional) | low |
| Questioner (`lib/agents/questioner.ts`) | 3 | Writes the questions for this idea, one lever each, single or multiple choice, with options in the idea's units, the numbers the cost maths needs (monthly volume, budget ceiling, severity of a mistake), and its pick for each | low |
| Researcher (`lib/agents/researcher.ts`) | 4 and 5 | Searches the web (at most 3 searches, none if nothing needs checking) for current model names, list prices, region availability and rules; replies with short notes and sources | low |
| Planner (`lib/agents/planner.ts`) | 4 | Picks the lowest level for each sub-step from the answers and the research, with a reason, 2 to 4 decision factors, a tag, an example output, an icon and up to two alternative levels; sums up what the answers add up to | medium |
| Architect (`lib/agents/architect.ts`) | 5 | Gives every sub-step its top three tools, services or models (one recommended) with hosting, "what when" and cost inputs (runs, tokens, prices), what "AI everywhere" would use instead, and the glue between steps | medium |
| Reporter (`lib/agents/reporter.ts`) | 6 | Writes the report's words (headline, summary for management, comparison on seven areas, risks, next steps) around figures the app computed | medium |
| Guide (`lib/agents/guide.ts`) | 4 and 5 | Ask Nex: answers questions about one card in at most 70 words and, when asked, proposes one change to it that the user applies | low |

Every prompt is built by `buildSystemPrompt` (`lib/agents/prompt.ts`) from the same five sections: **Role**, **Guardrails**, **Step by step**, **Input format**, **Output format**. All agents share guardrails on personal data (PII), hallucination, staying in role, prompt injection, safety and output discipline; each adds its own (the Splitter may not mention technology, the Questioner asks multiple choice only and never leads, the Researcher treats web pages as data, the Planner keeps people on decisions they own, the Architect must honour the answers and never invent a model or price, the Guide stays on its card and proposes at most one change, which the user must apply).

`lib/agents/run.ts` runs each stage and enforces in code what the prompts say: usable questions only (2 to 4 options, one per lever, a pick that exists), single choice where an answer must give one number, one level per step or the stage fails cleanly, a person checks every AI step when mistakes are serious, the stack covers every sub-step, and every string the agents write is scrubbed for personal details. **The cost is never the model's number:** the Architect supplies runs, tokens and prices, and `lib/flow/cost.ts` does the arithmetic. The model calls are injected, so tests and fixture mode drive the same orchestration as the live model.

- `app/api/nex/route.ts` takes one stage per request (`split`, `ask`, `plan`, `stack`, `report`, or `chat` for Ask Nex) and streams newline-delimited JSON: sub-step names, questions, levels, models and chat replies as they are written, and each web search as it happens. Personal details are removed before anything is sent; ideas are limited to 12-400 characters; each visitor gets 32 planning requests (about 8 ideas) and 40 Ask Nex messages per 10 minutes per server instance.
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

The browser test plays the five steps at desktop and mobile widths (drops a sub-step, adds one, keeps or changes Nex's picks while the answer cards lock in, plans, chats with Nex about a card, finds the stack and checks the cost working) and checks the no-key message. It fails on console errors. It needs Playwright, a fixture-mode server on port 3000 (`AI_FIT_CHECK_FAKE_ANALYSIS=1 npm start -- -p 3000`) and a keyless one on 3001 (`npm start -- -p 3001`):

```bash
npm run e2e
```

## How it is built

- `app/`: routes. `/` is the home page; `/idea?q=…` runs the five steps; `/api/nex` runs one stage.
- `lib/agents/`: the seven agents, the shared prompt structure and guardrails, the stage runner, live parsing of half-written output, and a test fixture.
- `lib/flow/`: the decision levers and how answers become facts, request and result schemas, the cost arithmetic, the per-tab session store and the Markdown export. `lib/levels.ts` defines the five levels.
- `components/flow/`: the five steps' screens, the step cards with Ask Nex, the answer cards, the mission card, the stepper and the live "Nex is working" view. `components/home/`: the hero backdrop and the video. `components/ui/`: shared primitives (`Card`, `Pill`, `Button`, `Stage`, `Icon`). `components/nex/`: Nex.
- `lib/claude.ts` and `lib/pii.ts` follow ai-tutor.
