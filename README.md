# AI Fit Check

A short decision game: **before we spend on AI, decide where it pays for itself.**

Pick an internal idea, break it into steps, and place each step on the AI ladder:

**No AI → Automation workflow → Specialist ML → LLM → Agent**

Then the real world pushes back with scenario cards: data sensitivity, hosting, geopolitics and data residency, model size and cost, quality and evaluation, vendor churn, build vs buy, and people's fears. Every choice moves five meters (Budget, Risk, Speed, Trust, Value) and updates a live build with an estimated monthly cost. The debrief gives a verdict and a one-page decision record you can paste into Confluence.

The deck evolves: what you answer decides which cards come next. For example, saying a bid contains CUI locks the public API, and only then brings in the geopolitics card. Keeping AI out of the commission mission skips the hosting question entirely.

## Tell your idea (live, with Claude)

Type any internal idea on the home page. Claude splits it into sub-features and picks the lowest rung of the ladder for each, with a reason, a data-sensitivity read and an overall recommendation. The sub-features stream onto the page as Claude writes them. The answer is validated against a strict schema, clamped to sane numbers, and turned into a full mission: you place each sub-feature yourself and see Claude's pick, then play a lever deck that adapts to any idea (hosting, residency, model size, quality, build vs buy, a cost curveball, people). Claude's recommendation and the model name are shown on the brief, the debrief and the decision record.

- `app/api/analyze/route.ts` streams newline-delimited JSON events. Personal details (emails, phones, IDs, card numbers) are removed before the idea is sent; ideas are limited to 12-400 characters; each visitor gets 8 analyses per 10 minutes per server instance.
- Default model `claude-opus-5-5` at medium effort, with the server-side refusal fallback enabled. Override with `ANTHROPIC_MODEL`.
- Each browser tab caches an analysis per idea, so a refresh doesn't pay twice.
- Without `ANTHROPIC_API_KEY` the site still works: the idea page says live analysis is off and points to the missions.

## Environment variables

See `.env.example`. On Vercel, add them under Project Settings → Environment Variables.

| Variable | Needed for | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | Tell your idea | Server-only. Set a monthly spend limit on the Anthropic Console as the real cost cap. |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-opus-5-5`. |
| `AI_FIT_CHECK_FAKE_ANALYSIS` | Tests only | `1` serves a canned analysis labelled "test fixture". Never set in production. |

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
- `lib/idea/`: the analysis schema, prompt, streaming name parser, analysis → mission conversion and a test fixture. `lib/missions/generic.ts` is the lever deck for any idea. `lib/claude.ts` and `lib/pii.ts` follow ai-tutor.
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
