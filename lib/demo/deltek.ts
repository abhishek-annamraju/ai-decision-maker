import { factsFrom, type Answers, type Question } from "@/lib/flow/questions";
import type { PlanResult, ReportResult, StackItem, StackOption, StackResult } from "@/lib/flow/schema";
import type { SubStep } from "@/lib/flow/store";
import type { Level } from "@/lib/levels";

/**
 * The /deltek-demo example: AI in project management at a fictional engineering firm that does
 * government work. Everything here is what the agents would return for this idea, written by hand so
 * the demo never calls a model; every cost on screen is still computed by the app (lib/flow/cost.ts).
 */
export const DEMO_IDEA = "Flag projects at risk of overrunning and draft the weekly status report for each project manager";
export const DEMO_FIRM = "Harbor & Pine Engineering";
export const DEMO_TITLE = "Project health & status assistant";
export const DEMO_ABOUT =
  "Spots projects heading over budget and drafts each project manager’s weekly status report from ERP data and notes, with the PM approving every report.";

export const DEMO_STEPS: SubStep[] = [
  { name: "Pull hours, costs and billing from the ERP", detail: "Sync every active project’s records each week.", icon: "link", chosen: true, custom: false },
  { name: "Chase missing timesheets", detail: "Remind anyone whose hours are missing.", icon: "bell", chosen: false, custom: false },
  { name: "Compare spend against budget and progress", detail: "Budget, actuals and earned value per project.", icon: "calculator", chosen: true, custom: false },
  { name: "Predict which projects will overrun", detail: "Rank projects by their chance of going over.", icon: "chart", chosen: true, custom: false },
  { name: "Read PM notes for new risks", detail: "Spot scope changes and client issues in free text.", icon: "chat", chosen: true, custom: false },
  { name: "Draft the weekly status report", detail: "A one-page report per project.", icon: "document", chosen: true, custom: false },
  { name: "PM reviews and sends the report", detail: "The project manager approves before the client sees it.", icon: "quality", chosen: true, custom: false },
];

/** Every sub-step kept, as after the demo ticks the timesheet step in. */
export const DEMO_KEPT = DEMO_STEPS.map((s) => ({ ...s, chosen: true }));

export const DEMO_QUESTIONS: Question[] = [
  {
    lever: "scale",
    topic: "Active projects",
    icon: "chart",
    ask: "How many active projects get a weekly status report?",
    why: "Volume decides what each report may cost.",
    unit: "project reports",
    options: [
      { label: "Under 50", amount: 130 },
      { label: "50 to 200", amount: 520 },
      { label: "200 to 500", amount: 1500 },
      { label: "Over 500", amount: 3000 },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "budget",
    topic: "Monthly budget",
    icon: "calculator",
    ask: "What can you spend each month to run it?",
    why: "It rules some models and hosting in or out.",
    unit: "",
    options: [
      { label: "Under $500", amount: 500 },
      { label: "$500 to $2,000", amount: 2000 },
      { label: "$2,000 to $10,000", amount: 10000 },
      { label: "More than $10,000", amount: null },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "data",
    topic: "Report content",
    icon: "lock",
    ask: "What goes into your project reports?",
    why: "Sensitive content limits where AI can run.",
    unit: "",
    options: [
      { label: "Hours, costs and billing", amount: null },
      { label: "Client contract values", amount: null },
      { label: "Notes naming staff or clients", amount: null },
      { label: "Controlled government information", amount: null },
    ],
    multi: true,
    suggested: [0, 1, 2],
  },
  {
    lever: "audit",
    topic: "Cost audits",
    icon: "document",
    ask: "Do government auditors review your project costs?",
    why: "Audited figures must be exact and traceable.",
    unit: "",
    options: [
      { label: "No", amount: null },
      { label: "On some government contracts", amount: null },
      { label: "On most of our work", amount: null },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "accuracy",
    topic: "Cost of a wrong flag",
    icon: "quality",
    ask: "If a report flags the wrong risk, what happens?",
    why: "Decides how closely people review drafts.",
    unit: "",
    options: [
      { label: "We correct it next week", amount: 1 },
      { label: "A client loses trust", amount: 2 },
      { label: "A billing or contract dispute", amount: 3 },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "adoption",
    topic: "PM attitude",
    icon: "people",
    ask: "How do project managers feel about AI drafting their reports?",
    why: "Decides how much stays in their hands.",
    unit: "",
    options: [
      { label: "Keen to try it", amount: null },
      { label: "Cautious: they want to edit", amount: null },
      { label: "Skeptical of AI", amount: null },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "hosting",
    topic: "Where data lives",
    icon: "data",
    ask: "Where do your project systems run today?",
    why: "Using what you have is faster to approve.",
    unit: "",
    options: [
      { label: "A vendor-hosted cloud ERP", amount: null },
      { label: "Microsoft Azure", amount: null },
      { label: "AWS", amount: null },
      { label: "Our own servers", amount: null },
    ],
    multi: true,
    suggested: [0, 1],
  },
];

/** The answers the demo gives: Nex's picks, except that auditors review most of this firm's work. */
export const DEMO_ANSWERS: Answers = DEMO_QUESTIONS.map((q) => (q.lever === "audit" ? [2] : q.suggested));
export const DEMO_FACTS = factsFrom(DEMO_QUESTIONS, DEMO_ANSWERS);

const L = (level: Level) => level;

export const DEMO_PLAN: PlanResult = {
  steps: [
    {
      level: L("automation"),
      why: "Copying records between systems on a schedule needs no model.",
      personChecks: false,
      tag: "No model needed",
      example: "Hours, costs and invoices for 120 projects synced at 6 a.m. Monday.",
      icon: "link",
      alternatives: [{ level: "none", tradeoff: "Free, but a coordinator exports spreadsheets every week." }],
      factors: [
        { label: "Fixed data feed", from: "task", lever: "other" },
        { label: "Audited source data", from: "answers", lever: "audit" },
      ],
    },
    {
      level: L("automation"),
      why: "Finding a missing timesheet is a lookup; the reminder is a template.",
      personChecks: false,
      tag: "Rules & reminders",
      example: "Reminder sent to 14 people missing last week’s hours.",
      icon: "bell",
      alternatives: [{ level: "llm", tradeoff: "Friendlier wording per person, at a cost, for no real gain." }],
      factors: [
        { label: "Exact lookup", from: "task", lever: "other" },
        { label: "Already on Microsoft 365", from: "answers", lever: "hosting" },
      ],
    },
    {
      level: L("none"),
      why: "Budget, spend and earned value are exact sums on audited figures.",
      personChecks: false,
      tag: "Exact maths",
      example: "Project 2417: 82% spent, 61% complete, flagged amber.",
      icon: "calculator",
      alternatives: [{ level: "automation", tradeoff: "Push the flags into the report automatically; still no model." }],
      factors: [
        { label: "Audited cost figures", from: "answers", lever: "audit" },
        { label: "Exact arithmetic", from: "task", lever: "other" },
        { label: "Disputes are costly", from: "answers", lever: "accuracy" },
      ],
    },
    {
      level: L("ml"),
      why: "Past projects show which patterns lead to overruns; a small model learns them.",
      personChecks: false,
      tag: "Predict & rank",
      example: "6 projects likely to overrun by 10% or more next month.",
      icon: "chart",
      alternatives: [
        { level: "none", tradeoff: "Simple thresholds; misses slow-building overruns." },
        { level: "llm", tradeoff: "Reads everything, but costs more and is hard to measure." },
      ],
      factors: [
        { label: "Years of project history", from: "task", lever: "other" },
        { label: "About 120 projects", from: "answers", lever: "scale" },
        { label: "Small model is enough", from: "task", lever: "modelcost" },
      ],
    },
    {
      level: L("llm"),
      why: "PM notes are free text; spotting a new risk needs language understanding.",
      personChecks: true,
      tag: "Understand & flag",
      example: "“Client asked for a third site visit” flagged as a scope risk.",
      icon: "chat",
      alternatives: [
        { level: "ml", tradeoff: "A keyword classifier; cheaper, but misses new phrasing." },
        { level: "none", tradeoff: "PMs flag risks by hand; slow but trusted." },
      ],
      factors: [
        { label: "Free-text notes", from: "task", lever: "other" },
        { label: "Notes name people", from: "answers", lever: "data" },
        { label: "Stays in your tenant", from: "answers", lever: "hosting" },
      ],
    },
    {
      level: L("llm"),
      why: "A short report from given figures and flags is light drafting work.",
      personChecks: true,
      tag: "Draft & summarise",
      example: "“Project 2417 is amber: spend is ahead of progress; a scope change is pending.”",
      icon: "document",
      alternatives: [{ level: "none", tradeoff: "PMs write every report; about an hour each a week." }],
      factors: [
        { label: "Writing from facts", from: "task", lever: "other" },
        { label: "PMs want to edit", from: "answers", lever: "adoption" },
        { label: "Budget under $2,000", from: "answers", lever: "budget" },
      ],
    },
    {
      level: L("none"),
      why: "A PM owns what the client is told; the draft only saves them time.",
      personChecks: true,
      tag: "A person decides",
      example: "Approved by the PM with one edit, then sent to the client.",
      icon: "quality",
      alternatives: [{ level: "automation", tradeoff: "Route approvals automatically; the PM still decides." }],
      factors: [
        { label: "Client-facing", from: "task", lever: "other" },
        { label: "Cautious PMs", from: "answers", lever: "adoption" },
        { label: "Trust matters", from: "answers", lever: "accuracy" },
      ],
    },
  ],
  factors: [
    { lever: "audit", weight: 3, from: "answers", note: "Cost figures come straight from the ERP, never from a model." },
    { lever: "adoption", weight: 3, from: "answers", note: "PMs edit and approve every report: AI drafts, they decide." },
    { lever: "accuracy", weight: 3, from: "answers", note: "A wrong flag costs client trust, so a PM reviews every AI result." },
    { lever: "data", weight: 2, from: "answers", note: "Notes name staff and clients, so they stay in your cloud tenant." },
    { lever: "hosting", weight: 2, from: "answers", note: "Azure OpenAI in your own tenant is quickest to approve." },
    { lever: "scale", weight: 2, from: "answers", note: "About 520 project reports a month keeps model costs small." },
    { lever: "budget", weight: 2, from: "answers", note: "Room for small models, not a frontier model everywhere." },
    { lever: "modelcost", weight: 2, from: "inferred", note: "Short notes and one-page reports need only small models." },
    { lever: "team", weight: 2, from: "inferred", note: "Buy the ERP connector; build only the forecast and prompts." },
    { lever: "maintenance", weight: 1, from: "inferred", note: "Retrain the overrun model each quarter on closed projects." },
    { lever: "churn", weight: 1, from: "inferred", note: "The drafting model can be swapped without touching the pipeline." },
    { lever: "hype", weight: 1, from: "inferred", note: "No “AI add-on” is needed for the budget maths." },
  ],
  summary: "3 of 7 steps use a model: a forecast and two small language models. The maths and the sign-off stay exact and human.",
  answersSummary: "About 120 projects a week, audited government work, notes that name people, cautious PMs, on Azure.",
  sources: [],
};

const PRICE = "Example list price, check before buying";
const RUNS = 520; // 120 projects × 52 weeks ÷ 12 months
const MISSING = 175; // about 400 staff, a tenth missing hours in a given week

const option = (o: Partial<StackOption> & Pick<StackOption, "model" | "kind" | "when" | "hosting" | "deployment" | "build" | "why">): StackOption => ({
  runsPerMonth: RUNS,
  inputTokens: 0,
  outputTokens: 0,
  usdPerMillionInput: 0,
  usdPerMillionOutput: 0,
  usdPerRunOther: 0,
  usdPerMonthFixed: 0,
  infraNote: "",
  priceNote: PRICE,
  ...o,
});

const item = (index: number, options: StackOption[], hasty: StackOption): StackItem => ({ index, options, recommended: 0, hasty });

export const DEMO_STACK: StackResult = {
  items: [
    item(
      0,
      [
        option({
          model: "ERP REST API + Azure Logic Apps",
          kind: "Scheduled integration",
          when: "Every Monday at 6 a.m.; works with ERPs that have a REST API, such as Deltek Vantagepoint.",
          hosting: "Your Azure tenant",
          deployment: "managed",
          build: "custom",
          why: "Moves records on a schedule; no model, nothing to guess.",
          usdPerRunOther: 0.0025,
        }),
        option({
          model: "Power Automate (premium)",
          kind: "Low-code workflow",
          when: "If no developer will own the integration.",
          hosting: "Microsoft 365 cloud",
          deployment: "saas",
          build: "ready",
          why: "Point-and-click to set up; a licence instead of a per-run price.",
          usdPerMonthFixed: 15,
          infraNote: "One premium licence for the flow owner",
        }),
      ],
      option({
        model: "AutoGen agent on GPT-5",
        kind: "Agent framework",
        when: "Decides what to fetch on every run.",
        hosting: "OpenAI API, US",
        deployment: "api",
        build: "custom",
        why: "An agent explores the ERP instead of a fixed sync.",
        inputTokens: 25000,
        outputTokens: 3000,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
    item(
      1,
      [
        option({
          model: "Power Automate reminder flow",
          kind: "Workflow",
          when: "Every Tuesday, for anyone missing last week’s hours.",
          hosting: "Microsoft 365 cloud",
          deployment: "saas",
          build: "ready",
          why: "A lookup and a template email; nothing for a model to do.",
          runsPerMonth: MISSING,
          priceNote: "Included in Microsoft 365",
        }),
        option({
          model: "Teams bot + Logic Apps",
          kind: "Workflow",
          when: "If reminders should arrive in Teams chat.",
          hosting: "Your Azure tenant",
          deployment: "managed",
          build: "custom",
          why: "Nudges people where they work; a little code to maintain.",
          runsPerMonth: MISSING,
          usdPerRunOther: 0.001,
        }),
      ],
      option({
        model: "GPT-5 writing each reminder",
        kind: "Frontier language model",
        when: "Writes a personal nudge for every person.",
        hosting: "OpenAI API, US",
        deployment: "api",
        build: "custom",
        why: "Personal wording for what is really a template.",
        runsPerMonth: MISSING,
        inputTokens: 1500,
        outputTokens: 300,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
    item(
      2,
      [
        option({
          model: "Budget-vs-actual rules in the ERP",
          kind: "Rules + formulas",
          when: "Every run; amber at 10% and red at 20% over plan.",
          hosting: "Your ERP",
          deployment: "saas",
          build: "ready",
          why: "Exact sums on audited figures; auditors can retrace every number.",
          priceNote: "No extra cost",
        }),
        option({
          model: "Power BI earned-value dashboard",
          kind: "BI dashboard",
          when: "If PMs want trends and drill-downs, not just flags.",
          hosting: "Microsoft 365 cloud",
          deployment: "saas",
          build: "ready",
          why: "The same exact maths, plus charts; a licence per viewer.",
          usdPerMonthFixed: 140,
          infraNote: "Power BI Pro for 10 viewers",
        }),
      ],
      option({
        model: "GPT-5 computing budget variance",
        kind: "Frontier language model",
        when: "Asks a model to do the sums.",
        hosting: "OpenAI API, US",
        deployment: "api",
        build: "custom",
        why: "Arithmetic by a language model: plausible, not exact.",
        inputTokens: 6000,
        outputTokens: 600,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
    item(
      3,
      [
        option({
          model: "LightGBM on Azure Machine Learning",
          kind: "Forecasting model",
          when: "Weekly batch scoring; retrain each quarter on closed projects.",
          hosting: "Your Azure tenant",
          deployment: "managed",
          build: "custom",
          why: "Learns overrun patterns from past projects; cheap in a weekly batch.",
          usdPerRunOther: 0.002,
        }),
        option({
          model: "Amazon SageMaker (XGBoost)",
          kind: "Forecasting model",
          when: "If the data team already works in AWS.",
          hosting: "AWS, US region",
          deployment: "managed",
          build: "custom",
          why: "The same approach on AWS; data would leave your Azure tenant.",
          usdPerRunOther: 0.003,
        }),
      ],
      option({
        model: "Gemini 2.5 Pro reading every ledger",
        kind: "Frontier language model",
        when: "Sends each project’s full ledger to guess at overruns.",
        hosting: "Google AI API, US",
        deployment: "api",
        build: "custom",
        why: "No model to train, but no way to measure how often it is right.",
        inputTokens: 40000,
        outputTokens: 500,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
    item(
      4,
      [
        option({
          model: "GPT-5 nano",
          kind: "Small language model",
          when: "Use for every note; send unclear ones to GPT-5 mini.",
          hosting: "Azure OpenAI, your tenant",
          deployment: "managed",
          build: "custom",
          why: "Spotting risks in short notes is light work for a small model.",
          inputTokens: 1500,
          outputTokens: 200,
          usdPerMillionInput: 0.05,
          usdPerMillionOutput: 0.4,
        }),
        option({
          model: "Claude Haiku 4.5",
          kind: "Small language model",
          when: "If the firm prefers Anthropic models on AWS.",
          hosting: "Amazon Bedrock, US region",
          deployment: "managed",
          build: "custom",
          why: "Strong at reading notes; moves this step to AWS.",
          inputTokens: 1500,
          outputTokens: 200,
          usdPerMillionInput: 1,
          usdPerMillionOutput: 5,
        }),
        option({
          model: "Llama 3.3 70B (open-weight)",
          kind: "Open-weight language model",
          when: "If notes may not reach any model provider.",
          hosting: "Private endpoint in your Azure network",
          deployment: "private",
          build: "custom",
          why: "Notes never leave your network, but the GPUs cost money idle or busy.",
          usdPerMonthFixed: 2900,
          infraNote: "Dedicated GPU endpoint, always on",
        }),
      ],
      option({
        model: "Llama 3.3 70B on a GPU server",
        kind: "Open-weight language model",
        when: "Self-hosted for every note, to be safe.",
        hosting: "Dedicated GPU server",
        deployment: "self-hosted",
        build: "custom",
        why: "Privacy by brute force: a GPU server running all month.",
        usdPerMonthFixed: 2900,
        infraNote: "GPU server, always on",
      })
    ),
    item(
      5,
      [
        option({
          model: "GPT-5 mini",
          kind: "Small language model",
          when: "Use by default; GPT-5 only for the largest programmes.",
          hosting: "Azure OpenAI, your tenant",
          deployment: "managed",
          build: "custom",
          why: "Writes a clear one-page report from the figures and flags it is given.",
          inputTokens: 4000,
          outputTokens: 700,
          usdPerMillionInput: 0.25,
          usdPerMillionOutput: 2,
        }),
        option({
          model: "GPT-5",
          kind: "Frontier language model",
          when: "Only if PMs rewrite most drafts from the small model.",
          hosting: "Azure OpenAI, your tenant",
          deployment: "managed",
          build: "custom",
          why: "Better on long, complex programmes, at about five times the cost.",
          inputTokens: 4000,
          outputTokens: 700,
          usdPerMillionInput: 1.25,
          usdPerMillionOutput: 10,
        }),
        option({
          model: "Claude Haiku 4.5",
          kind: "Small language model",
          when: "If the firm prefers Anthropic models on AWS.",
          hosting: "Amazon Bedrock, US region",
          deployment: "managed",
          build: "custom",
          why: "Comparable drafts; moves this step to AWS.",
          inputTokens: 4000,
          outputTokens: 700,
          usdPerMillionInput: 1,
          usdPerMillionOutput: 5,
        }),
      ],
      option({
        model: "Gemini 2.5 Pro",
        kind: "Frontier language model",
        when: "The biggest model for every report.",
        hosting: "Google AI API, US",
        deployment: "api",
        build: "custom",
        why: "A top model for a one-page summary.",
        inputTokens: 8000,
        outputTokens: 1500,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
    item(
      6,
      [
        option({
          model: "Approval step in Microsoft Teams",
          kind: "Person + approval",
          when: "Every report, before it reaches a client.",
          hosting: "Microsoft 365 cloud",
          deployment: "saas",
          build: "ready",
          why: "The PM owns what the client is told; one click to approve or edit.",
          priceNote: "Included in Microsoft 365",
        }),
        option({
          model: "Review queue in the ERP",
          kind: "Person + checklist",
          when: "If approvals should sit next to the project record.",
          hosting: "Your ERP",
          deployment: "saas",
          build: "ready",
          why: "Keeps the approval and the audit trail in one place.",
          priceNote: "No extra cost",
        }),
      ],
      option({
        model: "GPT-5 auto-send agent",
        kind: "AI agent",
        when: "Sends the reports it is confident about.",
        hosting: "OpenAI API, US",
        deployment: "api",
        build: "custom",
        why: "Takes the PM out of the loop to save time.",
        inputTokens: 5000,
        outputTokens: 600,
        usdPerMillionInput: 1.25,
        usdPerMillionOutput: 10,
      })
    ),
  ],
  glue: {
    pattern: "A Monday-morning pipeline: sync, compute, forecast, read notes, draft, then wait for each PM’s approval.",
    tools: "Azure Logic Apps, Teams approvals",
    why: "A fixed weekly sequence is simple to run and audit; no agent needed.",
  },
  fixedCosts: [{ item: "Project history store (Azure SQL)", usdPerMonth: 120, why: "Closed projects for the forecast and the audit trail." }],
  compliance: [
    {
      name: "DCAA audit trail",
      applies: "Most work is audited government contracting under FAR Part 31 cost rules.",
      action: "Take every cost figure straight from the ERP; log what each report used.",
      steps: [0, 2, 5],
      lever: "audit",
    },
    {
      name: "State privacy laws",
      applies: "PM notes name staff and client contacts (for example, CCPA in California).",
      action: "Strip names before a model reads notes; keep processing in your tenant.",
      steps: [4, 5],
      lever: "consent",
    },
    {
      name: "Client confidentiality",
      applies: "Contracts can limit who may process project information.",
      action: "Check contract terms before notes go to any model provider.",
      steps: [4, 5],
      lever: "data",
    },
  ],
  summary: "Rules and a workflow do the data and the maths; small models forecast, read notes and draft; every PM approves.",
  sources: [],
};

export const DEMO_REPORT: ReportResult = {
  verdict: "safeguards",
  headline: "AI drafts and forecasts; the maths and the decisions stay exact",
  subline:
    "Use a small forecast model and two small language models, keep every cost figure straight from the ERP, and have each PM approve before a client sees anything.",
  caution: "Never let a model produce or change a cost figure.",
  nexLine: "Four of the seven steps need no model at all. Spend on AI only where it reads, writes or forecasts, and keep your PMs in charge.",
  steps: [
    { index: 0, what: "Hours, costs and billing for every project sync each Monday.", review: "" },
    { index: 1, what: "Anyone missing last week’s hours gets a reminder.", review: "" },
    { index: 2, what: "Spend, progress and earned value are compared with exact rules.", review: "" },
    { index: 3, what: "A forecast ranks projects by their chance of overrunning.", review: "PMs treat the ranking as a prompt, not a verdict." },
    { index: 4, what: "A small model flags new risks in PM notes, quoting the sentence it used.", review: "The PM confirms or dismisses each flag." },
    { index: 5, what: "A small model drafts a one-page report from the figures and flags.", review: "The PM edits before approving." },
    { index: 6, what: "The PM approves or edits, then sends it to the client.", review: "The PM, for every report, every week." },
  ],
  dimensions: [
    { name: "Running cost", nex: "A small fraction of the cost", hasty: "Many times more, mostly a GPU server", better: "nex" },
    { name: "Build effort", nex: "A few weeks: sync, rules, a forecast, two prompts", hasty: "Quick to demo with one agent", better: "hasty" },
    { name: "Maintenance", nex: "A quarterly retrain plus prompts", hasty: "Agents and a GPU server to look after", better: "nex" },
    { name: "Risk & errors", nex: "Cost figures exact; AI output reviewed", hasty: "Model-computed figures can be wrong", better: "nex" },
    { name: "Data & compliance", nex: "Figures traceable for auditors; data in your tenant", hasty: "Figures written by models; hard to audit", better: "nex" },
    { name: "People & oversight", nex: "PMs approve every report", hasty: "An agent sends reports on its own", better: "nex" },
    { name: "Vendor lock-in", nex: "Mostly Microsoft; models swappable per step", hasty: "Three providers plus a server", better: "same" },
  ],
  bottomLine: "AI everywhere demos faster, but Nex’s plan costs far less, keeps cost figures audit-ready and keeps PMs in charge.",
  risks: [
    {
      title: "Model-made cost figures",
      risk: "If a model writes or rounds a cost, the report can disagree with the audited ledger.",
      action: "Insert every figure from the ERP into the draft; the model writes words only.",
      consider: "Show the source of each number in the report.",
    },
    {
      title: "Overtrusted forecasts",
      risk: "A ranking can look certain while being wrong for unusual projects.",
      action: "Show the forecast with its top reasons, and track how often it is right.",
      consider: "Retrain each quarter on closed projects.",
    },
    {
      title: "Names in PM notes",
      risk: "Notes name staff and client contacts, which privacy law and contracts protect.",
      action: "Strip names before notes reach the model; keep processing in your tenant.",
      consider: "Confirm client contract terms with legal.",
    },
  ],
  plan: [
    { when: "Week 1", goal: "Connect and baseline", tasks: ["Sync two months of hours and costs from the ERP", "Time how long PMs spend on weekly reports today"] },
    {
      when: "Weeks 2–3",
      goal: "Pilot with five PMs",
      tasks: ["Draft reports for 25 live projects each week", "Track edits per draft and flags confirmed", "Backtest the forecast on closed projects"],
    },
    { when: "Week 4", goal: "Decide on rollout", tasks: ["Compare PM hours and report quality with the baseline", "Decide: roll out, adjust or stop"] },
  ],
  assumptions: ["About 120 active projects reported weekly.", "Example list prices, not quotes.", "Two years of closed-project history for the forecast."],
};
