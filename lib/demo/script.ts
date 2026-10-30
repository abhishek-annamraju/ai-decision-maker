import { DEMO_ANSWERS, DEMO_FACTS, DEMO_FIRM, DEMO_IDEA, DEMO_KEPT, DEMO_PLAN, DEMO_QUESTIONS, DEMO_REPORT, DEMO_STACK, DEMO_STEPS, DEMO_TITLE } from "@/lib/demo/deltek";
import type { DemoExample } from "@/lib/demo/example";
import { beatsOf, scene, type Beat, type PlayerStep, type Scene } from "@/lib/demo/player";
import { hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { budgetCapOf } from "@/lib/flow/questions";
import { usesModel } from "@/lib/levels";

/**
 * The /deltek-demo timeline: the app's six steps on one project-management idea. Captions quote
 * figures the app computes from the demo's stack, so the narration and the screens always agree.
 */
export type SceneId =
  | "idea-type"
  | "idea-go"
  | "steps-found"
  | "steps-tick"
  | "steps-next"
  | "q-pick"
  | "q-audit"
  | "q-skip"
  | "q-done"
  | "fit-weighed"
  | "fit-mix"
  | "fit-none"
  | "fit-none-why"
  | "fit-llm"
  | "fit-options"
  | "stack-total"
  | "stack-open"
  | "stack-private"
  | "stack-rules"
  | "rep-verdict"
  | "rep-blueprint"
  | "rep-cost"
  | "rep-factors"
  | "rep-ship"
  | "rep-days";
export type DemoScene = Scene<SceneId>;

const nex = stackCost(DEMO_STACK);
const hasty = hastyCost(DEMO_STACK);
const cap = budgetCapOf(DEMO_FACTS);
const ai = DEMO_PLAN.steps.filter((s) => usesModel(s.level)).length;
const answered = DEMO_PLAN.factors.filter((f) => f.from === "answers").length;
const privateNotes = DEMO_STACK.items[4].options.find((o) => o.deployment === "private")!;
const times = Math.round(hasty.total / nex.total);

export const DEMO_TAGLINE = "Where AI pays for itself in project management, and where it doesn’t, before a dollar is spent.";

export const DEMO_STEPS_PLAYED: PlayerStep[] = [
  {
    n: 1,
    title: "Tell your idea",
    short: "Your idea",
    icon: "idea",
    badge: "Start with the work",
    headline: "Flag at-risk projects and draft the weekly status report.",
    does: ["A fictional engineering firm", "Government work", "120 active projects"],
  },
  {
    n: 2,
    title: "Break it into sub-steps",
    short: "Sub-steps",
    icon: "form",
    badge: "Nex splits it up",
    headline: "Seven sub-steps, each judged on its own.",
    does: ["Data sync", "Budget maths", "Forecasts, notes, drafts"],
  },
  {
    n: 3,
    title: "Answer a few questions",
    short: "Questions",
    icon: "chat",
    badge: "Questions for this idea",
    headline: "Only what Nex can’t infer: volume, budget, audits, people.",
    does: ["Written for this idea", "Nex pre-selects", "18 factors weighed"],
  },
  {
    n: 4,
    title: "Where AI fits",
    short: "Where AI fits",
    icon: "scale",
    badge: "The lowest level that works",
    headline: `${ai} of ${DEMO_STEPS.length} steps need a model. The maths needs none.`,
    does: ["No AI or automation first", "Decision factors shown", "Alternatives one click away"],
  },
  {
    n: 5,
    title: "Tech stack and cost",
    short: "Tech stack",
    icon: "chip",
    badge: "Real tools, computed cost",
    headline: `About ${usd(nex.total)} a month, against a ${cap ? usd(cap) : "set"} budget.`,
    does: ["Top 3 options per step", "Private-cloud costs included", "Compliance flagged"],
  },
  {
    n: 6,
    title: "The decision report",
    short: "Report",
    icon: "document",
    badge: "Ready to decide",
    headline: "A verdict, a blueprint and a plan for the first 30 days.",
    does: ["AI blueprint", `${times}× cheaper than AI everywhere`, "Risks to settle first"],
  },
];

/** Cues: CSS selectors, with "|text" to pick the element containing that text. */
const card = (list: string, name: string) => `ol[aria-label="${list}"] button[aria-expanded]|${name}`;
const PLAN_LIST = "Sub-steps and their level of AI";
const STACK_LIST = "Sub-steps and their tools";

const SCENES: Record<number, DemoScene[]> = {
  1: [
    scene("idea-type", "type", "A project-controls lead at a fictional engineering firm describes the idea in one sentence.", "#idea", {
      text: "Flag projects at risk of overrunning and draft the weekly status report for each project manager",
    }),
    scene("idea-go", "click", "Check it. Nex reads the idea and splits it into sub-steps it can judge one by one.", "button[type=submit]|Check it"),
  ],
  2: [
    scene("steps-found", "spotlight", "Nex found seven sub-steps, from syncing the ERP to the PM’s sign-off.", "fieldset ul"),
    scene("steps-tick", "click", "Chasing missing timesheets matters here: forecasts are only as good as the hours. Tick it in.", "label|Chase missing timesheets"),
    scene("steps-next", "point", "Keep, drop or add steps. Then a few questions about the idea as a whole.", "button|Next: a few questions"),
  ],
  3: [
    scene("q-pick", "point", "The questions are written for this idea. Nex pre-selects the typical answer: 50 to 200 projects.", "label|50 to 200"),
    scene("q-audit", "click", "Government auditors review most of this firm’s costs. Pick that: it will shape the plan.", "label|On most of our work"),
    scene(
      "q-skip",
      "point",
      "Factors that don’t fit this idea, like fairness, are never asked. Nex infers them instead.",
      "label|Cautious: they want to edit"
    ),
    scene("q-done", "click", "Seven questions answered. Now Nex decides where AI fits.", "button|Find where AI fits"),
  ],
  4: [
    scene(
      "fit-weighed",
      "spotlight",
      `Nex weighed ${DEMO_PLAN.factors.length} decision factors: ${answered} from the answers, ${DEMO_PLAN.factors.length - answered} inferred from the idea.`,
      'section[aria-labelledby="weighed-title"]'
    ),
    scene("fit-mix", "point", `${ai} of ${DEMO_STEPS.length} steps need a model. The rest are rules, a workflow or a person.`, "#fit-title"),
    scene("fit-none", "click", "Why no AI for the budget maths? Open the card.", card(PLAN_LIST, "Compare spend against budget")),
    scene("fit-none-why", "spotlight", "Audited cost figures and exact arithmetic: rules beat a model, and auditors can retrace them.", "li.col-span-full [aria-label='Decision factors']", {
      setup: [card(PLAN_LIST, "Compare spend against budget")],
    }),
    scene("fit-llm", "click", "Reading free-text PM notes for new risks is where a language model earns its keep.", card(PLAN_LIST, "Read PM notes for new risks")),
    scene("fit-options", "point", "Every card shows Nex’s pick and up to two alternatives, with what each trades.", "li.col-span-full fieldset", {
      setup: [card(PLAN_LIST, "Read PM notes for new risks")],
    }),
  ],
  5: [
    scene(
      "stack-total",
      "spotlight",
      `Every step gets a real tool. The total, ${usd(nex.total)} a month, is computed by the app, never guessed.`,
      'section[aria-labelledby="cost-title"]'
    ),
    scene("stack-open", "click", "Open the notes step: three options, each costed at this volume.", card(STACK_LIST, "Read PM notes for new risks")),
    scene(
      "stack-private",
      "click",
      `Want notes never to leave your network? A private-cloud model adds its GPUs: ${usd(optionMonthly(privateNotes))} a month.`,
      "label|Llama 3.3 70B",
      { setup: [card(STACK_LIST, "Read PM notes for new risks")] }
    ),
    scene("stack-rules", "spotlight", "Compliance that likely applies: the DCAA audit trail, privacy law and client confidentiality.", 'section[aria-labelledby="rules-title"]'),
  ],
  6: [
    scene("rep-verdict", "spotlight", "The verdict comes first: pilot, with safeguards. The reasons come from the plan, not a made-up score.", "section.card-shadow:has(#report-title)"),
    scene(
      "rep-blueprint",
      "click",
      "The AI blueprint: each step coloured by level. Pick one to see what happens, who reviews it and what it costs.",
      'ol[aria-label="Steps in the order the work flows"] button|Read PM notes'
    ),
    scene(
      "rep-cost",
      "spotlight",
      `Same outcome, different price tag: AI everywhere would cost about ${usd(hasty.total)} a month, ${times} times more.`,
      'section[aria-labelledby="cost-title"]'
    ),
    scene("rep-factors", "click", "The treemap shows how each factor shaped the plan. Audit rules decided two steps outright.", '[aria-label="Decision factors by influence"] button|Compliance & audit'),
    scene("rep-ship", "spotlight", "Before shipping: three things to get right, each with an action.", 'section[aria-labelledby="ship-title"]'),
    scene("rep-days", "spotlight", "And a proposed first 30 days, ending in a go or no-go decision.", 'section[aria-labelledby="days-title"]'),
  ],
};

export const DEMO_KEY_STEP = 4;
export const DEMO_BEATS: Beat<DemoScene>[] = beatsOf(DEMO_STEPS_PLAYED, (n) => SCENES[n] ?? [], DEMO_TAGLINE);
export const DEMO_SCENES = Object.values(SCENES).flat();

/** The Deltek demo as one example for the guided-demo screens. */
export const DELTEK_DEMO: DemoExample = {
  title: { main: "AI in project management", sub: "a guided demo" },
  tagline: DEMO_TAGLINE,
  cover: {
    icon: "chart",
    title: DEMO_FIRM,
    text: "A fictional engineering firm with about 120 active projects, much of it audited government work. Its project-controls lead wants AI to flag projects at risk and draft weekly status reports.",
  },
  endNote: "Harbor & Pine Engineering is fictional and every figure is an example. Costs are computed by the app from example list prices; nothing here calls a model.",
  nexLine: `${DEMO_FIRM} runs about 120 projects, many of them audited government work.`,
  idea: DEMO_IDEA,
  planTitle: DEMO_TITLE,
  steps: DEMO_STEPS,
  kept: DEMO_KEPT,
  questions: DEMO_QUESTIONS,
  answers: DEMO_ANSWERS,
  facts: DEMO_FACTS,
  plan: DEMO_PLAN,
  stack: DEMO_STACK,
  report: DEMO_REPORT,
  questionAt: { "q-pick": 0, "q-audit": 3, "q-skip": 5, "q-done": 6 },
  stepsPlayed: DEMO_STEPS_PLAYED,
  beats: DEMO_BEATS,
  keyStep: DEMO_KEY_STEP,
};
