# AI Fit Check

**Before we spend on AI, decide where it pays for itself.** Tell Nex an idea and it plans the idea's AI requirements in six simple steps:

1. **Tell your idea.** One sentence, or pick an example (RFP answers, Sales call → CRM, Commission calculation).
2. **Pick the sub-steps.** Nex lists the steps the work goes through as a grid of cards, each with an icon. Keep the ones that apply, drop the rest, add any it missed.
3. **Answer a few questions.** Nex writes 5 to 8 multiple-choice questions for this idea, in its own words and units ("How many RFPs and security questionnaires do you answer a month?", not "How many times will this run?"). Where several answers can apply (the kinds of data involved, the clouds in use), the question takes several. Nex weighs 18 decision factors for every idea: the 15 from the original mission game (data sensitivity, hosting, data residency, model origin, model size and cost, volume and cost at scale, vendor hype, build vs buy, quality and evaluation, vendor and model churn, change and maintenance, compliance and audit, privacy and consent law, fairness, adoption and trust) plus budget, speed and model choice. Only volume and budget are always asked, because the cost maths needs them. The questioner picks the few others only the user can settle for this idea (consent and residency for a sales-call tool, audit for a pay calculation, fairness for a hiring screen), and Nex infers the rest. Nex pre-selects the most likely answer (or answers) from domain knowledge; Next keeps it. Every question has "Not sure". Options are large cards with a small picture (stacks that grow with the amount for volume, budget and cost of a mistake). The answer list in the summary starts greyed and locks in each value as you answer.
4. **See where AI fits.** A grid of cards, one per sub-step, each with its level as a large badge (No AI, Automation, Classic ML, Language model, AI agent) an example of what the step produces, and the decision factors that settled it as tags (from your answers, like "Lost bids are costly", or from the work itself, like "Free-text writing"). Below the grid, every factor Nex weighed, shaded by how much it mattered and marked as answered or inferred. Opening a card shows why, and the top options: Nex's recommended level plus up to two others with their trade-offs, one click to switch. Nex checks the web first if a fact is unclear.
5. **Find the tech stack.** The same grid: every sub-step, AI or not, led by the tool or model in use and its monthly cost. Opening a card shows the top three options (Nex's recommendation marked) with their costs, where each runs (existing tool, public API, managed in your cloud, private cloud network, self-hosted) and whether it is ready-made or a custom build, the chosen one's "why" and "when", and the cost worked out (amounts under a cent show as "< $0.01", never "$0.00"). Self-hosted and private-network options include their infrastructure (GPU servers, private endpoints) as a fixed monthly cost. Then how the steps run together, the compliance that likely applies (GDPR, SOC 2, HIPAA and the like, with an action for each, marked as not legal advice), and the total against your budget.
6. **Generate the report.** A decision-ready page. The verdict leads (a label such as "Pilot with safeguards", with the reasons it rests on and no made-up score), with the AI fit, the monthly cost against the budget, the cost of AI everywhere, the saving and the biggest caution. Then the AI blueprint: the steps as a connected pipeline coloured by level, where each step opens to what happens, why this tech, who reviews it, its cost and the technical details. Then the cost reveal (Nex's plan against "AI everywhere" for the same steps, with the per-step difference and its caveats; the hasty choices vary by step as a real team's would), a treemap of the decision factors sized by how much each shaped the plan (Nex's judgment, labelled as such), the trade-offs on seven areas including where AI everywhere wins, three things to get right before shipping, and a proposed first 30 days. Every figure is computed by the app. It copies as Markdown or prints to PDF.

While Nex works, a loader says what it is doing ("Checking the facts on the web", "Choosing a level for each step (2 of 5)"), fills as results land and shows a spinner on each step still in progress.

Every card has **Ask Nex**: a short chat about that card ("Why this level?", "Switch to another provider"). Nex answers in a few plain sentences and, when asked for something different, proposes one concrete change (another level on the plan, another tool with its cost inputs on the stack) that the user applies with one click; changed cards are marked. A compact summary panel beside every step shows how the plan has evolved as facts, not prose: Nex's one-line read of the idea, the sub-steps and their levels, the answers, the cost against the budget and the verdict. Each part fills in as its step is done and is a shortcut back to it. The planning pages use the full width of the screen. Progress through the five steps is shown once, by the stepper at the top. The home page's photo sits behind every page. The interface is always light.

Reasons are short and plain, details sit behind "how we got this" and "sources", and a finished plan copies as Markdown.

## Nex's agents

Behind Nex, seven agents with their own system prompt, effort level and output format:

| Agent | Step | Job | Effort |
|---|---|---|---|
| Splitter (`lib/agents/splitter.ts`) | 2 | Rejects off-topic or harmful ideas, says what the idea is about, and lists 4 to 7 sub-steps (core or optional) | low |
| Questioner (`lib/agents/questioner.ts`) | 3 | Chooses which decision factors to ask about for this idea (volume and budget always) and writes a question for each, single or multiple choice, with options in the idea's units, the numbers the cost maths needs (monthly volume, budget ceiling, severity of a mistake), and its pick for each | low |
| Researcher (`lib/agents/researcher.ts`) | 4 and 5 | Searches the web (at most 3 searches, none if nothing needs checking) for current model names, list prices, region availability and rules; replies with short notes and sources | low |
| Planner (`lib/agents/planner.ts`) | 4 | Picks the lowest level for each sub-step from the answers and the research, with a reason, 2 to 4 decision factors, a tag, an example output, an icon and up to two alternative levels; rates every decision factor that bears on the idea (weight 1 to 3, from the answers or inferred, with a note) | medium |
| Architect (`lib/agents/architect.ts`) | 5 | Gives every sub-step its top three tools, services or models (one recommended) with hosting, deployment, ready-made or custom, "what when" and cost inputs (runs, tokens, prices, fixed infrastructure), what "AI everywhere" would use instead, the glue between steps and the compliance that likely applies | medium |
| Reporter (`lib/agents/reporter.ts`) | 6 | Writes the report's words (verdict, headline, what each step does and who reviews it, comparison on seven areas, three risks with actions, a first 30 days, assumptions) around figures the app computed, without inventing benchmarks | medium |
| Guide (`lib/agents/guide.ts`) | 4 and 5 | Ask Nex: answers questions about one card in at most 70 words and, when asked, proposes one change to it that the user applies | low |

Every prompt is built by `buildSystemPrompt` (`lib/agents/prompt.ts`) from the same five sections: **Role**, **Guardrails**, **Step by step**, **Input format**, **Output format**. All agents share guardrails on personal data (PII), hallucination, staying in role, prompt injection, safety and output discipline; each adds its own (the Splitter may not mention technology, the Questioner asks multiple choice only and never leads, the Researcher treats web pages as data, the Planner keeps people on decisions they own, the Architect must honour the answers and never invent a model or price, the Guide stays on its card and proposes at most one change, which the user must apply).

`lib/agents/run.ts` runs each stage and enforces in code what the prompts say: usable questions only (2 to 4 options, one per lever, a pick that exists), single choice where an answer must give one number, one level per step or the stage fails cleanly, factor ratings marked "from your answers" only for factors the user actually answered, a person checks every AI step when mistakes are serious, the stack covers every sub-step, and every string the agents write is scrubbed for personal details. **The cost is never the model's number:** the Architect supplies runs, tokens and prices, and `lib/flow/cost.ts` does the arithmetic. The model calls are injected, so tests and fixture mode drive the same orchestration as the live model.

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
| `ADMIN_KEY` | `/admin` | The key that opens the admin page. Without it, the page stays locked. Server-only. |
| `DATABASE_URL` | `/admin` | Postgres for visits and ideas (Vercel's Neon or Postgres integration sets `POSTGRES_URL`, which also works). Tables are created on first use. Without it they stay in server memory: fine locally, lost on restart. |
| `AI_FIT_CHECK_FAKE_ANALYSIS` | Tests only | `1` runs the agent pipeline against a canned fixture instead of the model, labelled "Test data, not a live plan". Never set in production. |
| `AI_FIT_CHECK_FAKE_DELAY_MS` | Tests only | Pacing of the fixture's streamed chunks (default 350). |

## Home page

One screen: the headline, the idea box with three examples, and a short "how it works" video that plays the five steps (idea, sub-steps, questions, where AI fits, tech stack and cost) and stops on the last frame, with play, pause, replay and a scrubber. Its example is the test fixture's, and its cost is computed by the same code as a real plan (`lib/howVideo.ts`, tested).

**Nex**, the guide from our Entrepreneurial Investigator app (`ai-idea-validator`), says one short line at each step. The look follows that app's warm editorial palette and type. Level colours are checked for colour-blind safety in light and dark mode, and every level also shows its name.

Costs are estimates from list prices, for comparing options, not vendor quotes.

## Guided demo: `/deltek-demo`

A three-minute walkthrough of the whole flow on one project-management idea, played like a video over the real screens. A project-controls lead at Harbor & Pine Engineering, a fictional firm with about 120 active projects and audited government work, wants AI to flag projects at risk of overrunning and draft each project manager's weekly status report.

Each of the six steps opens with a title card. Then a cursor clicks and points at the live app while a subtitle explains:
- **Sub-steps:** ticking in "Chase missing timesheets".
- **Questions:** questions written for this idea, including one about government cost audits.
- **Where AI fits:** why the budget maths needs no AI, and why reading PM notes needs a language model.
- **Tech stack:** the cost of a private-network model.
- **Compliance:** the DCAA audit trail and privacy law.
- **Report:** the verdict, the blueprint, the cost against AI everywhere, the factor treemap and the first 30 days.

Playback works like a video player:
- Play, pause, seek and change speed (1×, 1.5×, 2×).
- Space plays and pauses; the arrow keys step through moments.
- The step list jumps to any step, and `#step-N` links open one.
- Paused, the screen is yours to click.

Every moment starts from the script’s state, so seeking always lands in the same place. The stage has no scrollbar: it scrolls itself so each moment’s target sits mid-stage, and follows a card as it opens. Scripted clicks really click the screen. Reduced motion shows every moment complete, without the cursor glide.

The example's data is written by hand (`lib/demo/deltek.ts`), so the demo never calls a model, but every cost on screen and in the narration is computed by the app. The player (`components/demo/Player.tsx`, `lib/demo/player.ts`) follows the AI Context Database demos; the timeline is in `lib/demo/script.ts`. The screens (`components/demo/GuidedDemo.tsx`) take an example, `DemoExample` in `lib/demo/example.ts`: the data plus its script, so each demo is data, not a copy of the screens.

## Universal demo: `/demo`

The same walkthrough on an idea almost any company has, to share beyond Deltek. Fernhill & Co., a fictional company that sells online, gets about 3,000 support emails a month, some from EU customers. Its support lead wants AI to sort the emails, find the right help article and draft replies for the team.

The six steps play the same way. The moments that differ:
- **Sub-steps:** ticking in "Apply the refund policy".
- **Questions:** picking "Including the EU or UK" for where the data may be processed.
- **Where AI fits:** why refunds need written rules, not a model, and why drafting a reply needs a language model.
- **Tech stack:** the models run in an EU region; a private-network model would add its GPUs.
- **Compliance:** GDPR, card data rules and a retention policy.
- **Report:** the treemap shows data residency deciding where the models run.

The example and its script are in `lib/demo/universal.ts`.

## How Nex decides: `/dummy`

An infographic in motion, played with the same player as `/deltek-demo` but bare: it starts as soon as the page opens and plays straight through on the chart, with captions streaming over it. There is no cover, no step list and no title card between areas; the controls underneath pause, seek, change speed and replay.

The story is written for a general audience. It opens on a question, "Where does AI belong, and which AI?", asked of one government bid, then splits the idea into six sub-parts (reading the tender, finding past answers, drafting, the price sheet, sign-off and assembling the document). Each sub-part gets its own level of AI and, once cost comes in, its own monthly cost; the total is their sum, so only the parts that need a model pay for one. It then follows the idea at a fictional firm that bids for government work through the six factor areas: the work itself, cost, data and law, quality and risk, tech and vendors, and people. As each area comes in, arrows run to the decisions it changes and those cards update, showing what they were before. The seven decisions are: is AI needed, which model, where to run it, human review, build or buy, cost and the rules to follow. Three surprises carry it: only one sub-part needs a language model and the prices get no AI, a person signs every answer, and the 4 bids a year with secret government information get no AI at all (a private AI just for drafting them would take the cost from about $84 to $2,984 a month). It ends on the takeaway: the right amount of AI for each part, and none where it doesn't belong. The data is in `lib/demo/decisions.ts`; costs come from the app's own arithmetic.

### Downloads for LinkedIn

`/dummy` offers three downloads in its header:
- **Video:** `public/media/how-nex-decides.mp4`, 1920×1080 H.264, about 75 seconds: recorded from `/dummy?speed=2`, from the title card to the end card.
- **Video 4:5:** `public/media/how-nex-decides-portrait.mp4`, the same at 1080×1350 with the text about 25% larger, for phones.
- **Carousel:** `public/media/how-nex-decides-carousel.pdf`, 10 screenshots of the `/dummy` screen itself, one per 1080×1350 page (LinkedIn's 4:5 document size), each taken as its caption finishes: the hook, the split into sub-parts, what each factor area decided (with each sub-part's cost, and the data-and-law question that sets up the twist), and the end.

**Recording mode.** `/dummy?speed=N` (0.5 to 4) is for screen recording: captions stream and the cursor moves N times faster, but each finished caption still holds 1.3 seconds and the final summary at least 5. It opens on a title card ("Where does AI belong, and which AI?") and closes on an end card (the takeaway, where to try it, and the author's name), and hides the playback controls and buttons; Space still plays and pauses. `?speed=2` runs about 75 seconds from title to end card, `?speed=1.6` about 86. Without the parameter the page plays as scripted (about 113 seconds, no cards).

All three are recorded from the page, so after changing the story or the screen, record them again and commit the files. This needs a production server and ffmpeg with libx264:

```bash
npm run build && npm start
```

```bash
npm run export:dummy
```

The export fails if a moment can't be reached or ends before its screenshot; the unit tests check both files exist.

## Admin: `/admin`

The visitor page from the AI Context Database, opened with a key: enter `ADMIN_KEY` and the browser stays unlocked for 12 hours (an httpOnly cookie holding a signature of the key, never the key), or until **Lock**. A wrong key is slowed down; changing the key locks every browser out. The page is not indexed and isn't counted in the visits.

- **Totals:** unique visitors (by IP), page views, visitors today, average time on a page, average demo watch time and ideas checked.
- **Ideas:** how many ideas reached each of the six steps, and each idea (personal details removed) with the steps it reached, its Ask Nex messages and failed requests.
- **Demo video:** each view of `/deltek-demo` with the time watched (and playing), how far it got and the time on each step.
- **Sessions:** one per browser tab: the pages in order, time on site, and whether the visitor is still there.
- **By IP address**, and **Latest visits** with each page's time in view and status (on the page now, in a background tab, went to another page, closed the tab, or no signal).
- A period (24 hours, 7, 30 or 90 days), a filter, and a CSV download of the visitors.

Every page sends a small beacon when it opens and "still here" signals while it stays open (`components/VisitBeacon.tsx`, `lib/visits/`), with no login or cookie: a random id per page view and per browser tab. Time counts only while the page is in view. The IP and rough location come from the host's headers (Vercel sets them). Everything is kept for 90 days.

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

The browser test plays the six steps at desktop and mobile widths (drops a sub-step, adds one, keeps or changes Nex's picks while the answer cards lock in, plans, chats with Nex about a card, finds the stack and checks the cost working, compliance and deployments, then generates the report and opens a blueprint step and a factor) and checks the no-key message. It then steps through every moment of `/deltek-demo`, `/demo` and `/dummy` on both sizes, checking each one finds what it points at, that a scripted click really picks an answer (again after going back), and that nothing is wider than the screen. Last, it checks `/admin`: locked, a wrong key refused, then open with the ideas, demo views and visitors from its own run, and locked again. It fails on console errors and on any page wider than the screen. The store's tests also run against a real Postgres when `TEST_DATABASE_URL` is set. It needs Playwright, a fixture-mode server on port 3000 (`AI_FIT_CHECK_FAKE_ANALYSIS=1 ADMIN_KEY=e2e-admin-key npm start -- -p 3000`) and a keyless one on 3001 (`npm start -- -p 3001`):

```bash
npm run e2e
```

## How it is built

- `app/`: routes. `/` is the home page; `/idea?q=…` runs the six steps; `/api/nex` runs one stage; `/deltek-demo` and `/demo` are the guided demos; `/dummy` is how Nex decides; `/admin` and `/api/admin` the admin page; `/api/visit` and `/api/visit/ping` take the visit beacon.
- `lib/visits/`: visit timing (shared by browser and server), the beacon client, the Postgres or in-memory store, the admin view's aggregation and the admin key. `lib/demo/`: the demos' timelines and examples. `components/demo/`: the player and the demo screens.
- `lib/agents/`: the seven agents, the shared prompt structure and guardrails, the stage runner, live parsing of half-written output, and a test fixture.
- `lib/flow/`: the decision factors and how answers become facts, the factor treemap's data and squarified layout (`factors.ts`, `treemap.ts`), request and result schemas, the cost arithmetic, the per-tab session store and the Markdown export. `lib/levels.ts` defines the five levels.
- `components/flow/`: the five steps' screens, the step cards with Ask Nex, the answer cards, the mission card, the stepper and the live "Nex is working" view. `components/home/`: the hero backdrop and the video. `components/ui/`: shared primitives (`Card`, `Pill`, `Button`, `Stage`, `Icon`). `components/nex/`: Nex.
- `lib/claude.ts` and `lib/pii.ts` follow ai-tutor.
