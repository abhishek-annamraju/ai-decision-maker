# AI Fit Check

A short decision game: **before we spend on AI, decide where it pays for itself.**

Pick an internal idea, break it into steps, and place each step on the AI ladder:

**No AI → Automation workflow → Specialist ML → LLM → Agent**

Then the real world pushes back with scenario cards: data sensitivity, hosting, geopolitics and data residency, model size and cost, quality and evaluation, vendor churn, build vs buy, and people's fears. Every choice moves five meters (Budget, Risk, Speed, Trust, Value) and updates a live build with an estimated monthly cost. The debrief gives a verdict and a one-page decision record you can paste into Confluence.

The deck evolves: what you answer decides which cards come next. For example, saying a bid contains CUI locks the public API, and only then brings in the geopolitics card. Keeping AI out of the commission mission skips the hosting question entirely.

## Tell your idea: Nex plans it with four agents

Type any internal idea on the home page and Nex plans its AI requirements. Behind Nex, four agents run in sequence, one per step of the journey, each with its own system prompt, effort level and output schema:

| Step | Agent | Job | Effort |
|---|---|---|---|
| Tell your idea | Intake (`lib/agents/intake.ts`) | Turns the idea into a neutral brief (title, team, today, volume, budget, data sensitivity) or rejects it as off-topic or harmful | low |
| Split it into sub-features | Splitter (`lib/agents/splitter.ts`) | Splits the brief into 3 to 6 steps of work, without mentioning AI | medium |
| Plan the level for each | Planner (`lib/agents/planner.ts`) | Picks the lowest rung of the ladder for each step, with acceptable alternatives and a reason | medium |
| Let AI tell what works best | Advisor (`lib/agents/advisor.ts`) | Writes the overall recommendation, 2 to 3 watch-outs and a lesson, without changing the plan | low |

Every prompt is built by `buildSystemPrompt` (`lib/agents/prompt.ts`) from the same five sections: **Role**, **Guardrails**, **Step by step**, **Input format**, **Output format**. All agents share guardrails on personal data (PII), hallucination, staying in role, prompt injection, safety and output discipline; each adds its own (for example, the Splitter may not mention AI, the Planner must keep human-owned decisions at "none", the Advisor may not change the plan). Each agent receives only the previous agents' checked output, wrapped in data tags.

`lib/agents/pipeline.ts` orchestrates them and also enforces in code what the prompts say: one level per step or the run fails cleanly, human-gated steps stay with a person, and every string the agents write is scrubbed for personal details as a backstop. The model call is injected, so tests and the fixture mode drive the same orchestration as the live model.

Progress streams to the page: each agent lights up as it works, sub-features appear as the Splitter writes them, and levels land on them as the Planner decides. The result becomes a full mission: you place each sub-feature yourself and see Nex's pick, then play a lever deck that adapts to any idea. Nex's recommendation and watch-outs appear on the brief and debrief; the decision record also notes which model the agents ran on.

- `app/api/analyze/route.ts` streams newline-delimited JSON events. Personal details (emails, phones, IDs, card numbers) are removed before the idea is sent; ideas are limited to 12-400 characters; each visitor gets 8 plans per 10 minutes per server instance.
- The agents run on `claude-opus-5-5` by default, with the server-side refusal fallback enabled. Override with `ANTHROPIC_MODEL`.
- Each browser tab caches a plan per idea, so a refresh doesn't pay twice.
- Without `ANTHROPIC_API_KEY` the site still works: the idea page says live planning is off and points to the missions.

## Environment variables

See `.env.example`. On Vercel, add them under Project Settings → Environment Variables.

| Variable | Needed for | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Tell your idea | Server-only. Set a monthly spend limit on the Anthropic Console as the real cost cap. |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-opus-5-5`. |
| `AI_FIT_CHECK_FAKE_ANALYSIS` | Tests only | `1` runs the agent pipeline against a canned fixture instead of the model, labelled "Test data, not a live plan". Never set in production. |
| `AI_FIT_CHECK_FAKE_DELAY_MS` | Tests only | Pacing of the fixture's streamed chunks (default 350). |

## Missions

| Mission | Team | What it teaches |
|---|---|---|
| RFP & security questionnaire answers | Proposals & sales | Search does the heavy lifting; data rules decide hosting before anyone picks a model |
| Sales call → CRM update | Sales | Specialist ML and automation do most of the work; consent law and use of data on people are the real risks |
| Sales commission calculation | Finance ops | Pay must be exact and auditable, so **no AI wins** |

The home page fits in one screen: the headline, the three missions to choose from, and a short "how it works" video beside them. The video plays four steps in one screen (tell your idea, split it into sub-features, plan the level for each, let AI tell what works best), stops on the last frame, and has play, pause, replay and a scrubber. Every frame comes from the example run in `lib/showcase.ts`; the timeline itself is the pure, tested `lib/howVideo.ts`.

**Nex**, the guide from our Entrepreneurial Investigator app (`ai-idea-validator`), reacts to every moment: curious on a scene card, confused when a step climbs too high, surprised by a curveball, proud at a milestone. The look follows that app's warm editorial palette and type.

Infographics are computed from the game engine, not drawn by hand: the ladder staircase with cost per 1,000 tasks, a process map of the idea, the AI mix across steps, monthly cost against the budget line, a before → after impact strip after every choice, and last-run ticks on the debrief scorecard. Chart colours are checked for colour-blind safety in light and dark mode, and every coloured mark also has a text label.

The company is fictional and the data is synthetic. Costs are illustrative estimates for comparing options, not vendor quotes.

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

The browser smoke test plays two missions at desktop and mobile widths and fails on console errors. It needs Playwright and a running server (`npm run build && npm start`):

```bash
npm run e2e
```

The idea test types an idea, watches it stream, plays the resulting mission and checks the no-key message. It needs a fixture-mode server on port 3000 (`AI_FIT_CHECK_FAKE_ANALYSIS=1 npm start -- -p 3000`) and a keyless one on 3001 (`npm start -- -p 3001`):

```bash
npm run e2e:idea
```

## How it is built

- `app/`: routes. `/` is the home page; `/mission/[id]` plays an authored mission (statically generated); `/idea?q=…` analyses and plays a visitor's idea; `/api/analyze` calls Claude.
- `lib/agents/`: the four agents, the shared prompt structure and guardrails, and the pipeline. `lib/idea/`: the assembled analysis schema, streaming parsers, analysis → mission conversion and a test fixture. `lib/missions/generic.ts` is the lever deck for any idea. `lib/claude.ts` and `lib/pii.ts` follow ai-tutor.
- `lib/engine.ts`, `lib/types.ts`, `lib/record.ts`: pure game logic: scoring, cost model, card branching and the decision record. Unit-tested in `lib/engine.test.ts`.
- `lib/catalog.ts`: the ladder, model tiers, hosting environments, prices and meters.
- `lib/missions/`: each mission is plain data (steps, cards, options, effects). Add a mission by adding a file and listing it in `index.ts`.
- `lib/game-store.ts`: Zustand store that remembers each mission's latest result in the browser.
- `components/ui/`: shared primitives (`Card`, `Pill`, `Button`) using the same theme tokens as our other apps.
- `components/game/`: the game screens: brief, breakdown, cards, debrief, meters, the live build panel and Nex.
- `components/home/`: the home hero: backdrop and the how-it-works video.
- `lib/showcase.ts`, `lib/howVideo.ts`: the example run the video shows (computed by the engine) and the video's timeline, both tested.
- `components/viz/`: the infographics (ladder, lever map, process map, AI mix, cost bar, impact strip).
- `lib/nex.ts`: which pose and line Nex uses for each moment. Sprites live in `public/nex/`.
