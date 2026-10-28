# AI Fit Check

A short decision game: **before we spend on AI, decide where it pays for itself.**

Pick an internal idea, break it into steps, and place each step on the AI ladder:

**No AI → Automation workflow → Specialist ML → LLM → Agent**

Then the real world pushes back with scenario cards: data sensitivity, hosting, geopolitics and data residency, model size and cost, quality and evaluation, vendor churn, build vs buy, and people's fears. Every choice moves five meters (Budget, Risk, Speed, Trust, Value) and updates a live build with an estimated monthly cost. The debrief gives a verdict and a one-page decision record you can paste into Confluence.

The deck evolves: what you answer decides which cards come next. For example, saying a bid contains CUI locks the public API, and only then brings in the geopolitics card. Keeping AI out of the commission mission skips the hosting question entirely.

## Missions

| Mission | Team | What it teaches |
|---|---|---|
| RFP & security questionnaire answers | Proposals & sales | Search does the heavy lifting; data rules decide hosting before anyone picks a model |
| Sales call → CRM update | Sales | Specialist ML and automation do most of the work; consent law and use of data on people are the real risks |
| Sales commission calculation | Finance ops | Pay must be exact and auditable, so **no AI wins** |

The home page is a two-minute warm-up journey under a full-bleed hero: **Spot the rung** (three think-first ladder tasks on a tappable staircase), **Feel the cost** (predict the agent-vs-automation gap, then drag the volume), and **One choice, five meters** (a real mission card run through the engine). A sticky journey bar tracks where you are and what's done; finishing the warm-up unlocks Nex's "ready" moment above the missions, though every mission is open from the start.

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

## How it is built

- `app/`: routes. `/` is the mission list; `/mission/[id]` plays a mission (statically generated for each mission).
- `lib/engine.ts`, `lib/types.ts`, `lib/record.ts`: pure game logic: scoring, cost model, card branching and the decision record. Unit-tested in `lib/engine.test.ts`.
- `lib/catalog.ts`: the ladder, model tiers, hosting environments, prices and meters.
- `lib/missions/`: each mission is plain data (steps, cards, options, effects). Add a mission by adding a file and listing it in `index.ts`.
- `lib/game-store.ts`: Zustand store that remembers each mission's latest result in the browser.
- `components/ui/`: shared primitives (`Card`, `Pill`, `Button`) using the same theme tokens as our other apps.
- `components/game/`: the game screens: brief, breakdown, cards, debrief, meters, the live build panel and Nex.
- `components/home/`: the home journey: hero backdrop, journey bar, the three warm-ups and the scroll-in reveal.
- `lib/warmup.ts`, `lib/warmup-store.ts`: warm-up tasks, cost maths and saved progress.
- `components/viz/`: the infographics (ladder, how it works, process map, AI mix, cost bar, impact strip).
- `lib/nex.ts`: which pose and line Nex uses for each moment. Sprites live in `public/nex/`.
