import type { DemoExample } from "@/lib/demo/example";
import { beatsOf, scene, type PlayerStep, type Scene } from "@/lib/demo/player";
import { hastyCost, optionMonthly, stackCost, usd } from "@/lib/flow/cost";
import { budgetCapOf, factsFrom, type Question } from "@/lib/flow/questions";
import type { PlanResult, ReportResult, StackItem, StackOption, StackResult } from "@/lib/flow/schema";
import type { SubStep } from "@/lib/flow/store";
import { usesModel } from "@/lib/levels";

/**
 * /demo: the guided demo on an example any company has, a customer-support inbox. Fernhill & Co. is a
 * fictional mid-size company that sells online, gets about 3,000 support emails a month and has
 * customers in the EU. Written as the agents would return it, so no model is called; every cost on
 * screen and in the captions is computed by the app.
 */
const FIRM = "Fernhill & Co.";
const IDEA = "Answer customer support emails faster by sorting them, finding the right answer and drafting replies for our team";

const STEPS: SubStep[] = [
  { name: "Collect emails from the support inbox", detail: "Bring every new email into one queue.", icon: "mail", chosen: true, custom: false },
  { name: "Look up the customer's orders", detail: "Find their recent orders by email address.", icon: "data", chosen: true, custom: false },
  { name: "Sort each email by topic and urgency", detail: "Tag it so it reaches the right person in time.", icon: "form", chosen: true, custom: false },
  { name: "Find the right help article", detail: "Suggest the articles most likely to answer it.", icon: "search", chosen: true, custom: false },
  { name: "Draft a reply", detail: "Write a first reply from the order and the article.", icon: "edit", chosen: true, custom: false },
  { name: "Apply the refund policy", detail: "Approve or decline refunds by the written rules.", icon: "calculator", chosen: false, custom: false },
  { name: "Agent reviews and sends", detail: "A support agent checks and sends every reply.", icon: "quality", chosen: true, custom: false },
];
const KEPT = STEPS.map((s) => ({ ...s, chosen: true }));

const QUESTIONS: Question[] = [
  {
    lever: "scale",
    topic: "Emails a month",
    icon: "mail",
    ask: "How many customer emails does your team get a month?",
    why: "Volume decides what each reply may cost.",
    unit: "emails",
    options: [
      { label: "Under 1,000", amount: 500 },
      { label: "1,000 to 5,000", amount: 3000 },
      { label: "5,000 to 20,000", amount: 12000 },
      { label: "Over 20,000", amount: 30000 },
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
    topic: "Email content",
    icon: "lock",
    ask: "What do customer emails usually contain?",
    why: "Sensitive content limits where AI can run.",
    unit: "",
    options: [
      { label: "Order and delivery details", amount: null },
      { label: "Names and addresses", amount: null },
      { label: "Payment details", amount: null },
      { label: "Health or other sensitive data", amount: null },
    ],
    multi: true,
    suggested: [0, 1],
  },
  {
    lever: "residency",
    topic: "Customer location",
    icon: "data",
    ask: "Where are most of your customers?",
    why: "Some places set rules on where data is processed.",
    unit: "",
    options: [
      { label: "Mostly in our own country", amount: null },
      { label: "Including the EU or UK", amount: null },
      { label: "Worldwide", amount: null },
    ],
    multi: false,
    suggested: [0],
  },
  {
    lever: "accuracy",
    topic: "Cost of a wrong reply",
    icon: "quality",
    ask: "If a reply gives a wrong answer, what happens?",
    why: "Decides how closely people review drafts.",
    unit: "",
    options: [
      { label: "The customer writes again", amount: 1 },
      { label: "We could lose the customer", amount: 2 },
      { label: "A refund or legal dispute", amount: 3 },
    ],
    multi: false,
    suggested: [1],
  },
  {
    lever: "adoption",
    topic: "Team attitude",
    icon: "people",
    ask: "How does your support team feel about AI drafting replies?",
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
    topic: "Where systems run",
    icon: "data",
    ask: "Where do your systems run today?",
    why: "Using what you have is faster to approve.",
    unit: "",
    options: [
      { label: "A helpdesk app (e.g. Zendesk)", amount: null },
      { label: "AWS", amount: null },
      { label: "Microsoft Azure", amount: null },
      { label: "Google Cloud", amount: null },
    ],
    multi: true,
    suggested: [0, 1],
  },
];

/** Nex's picks, except that this company has customers in the EU. */
const ANSWERS = QUESTIONS.map((q) => (q.lever === "residency" ? [1] : q.suggested));
const FACTS = factsFrom(QUESTIONS, ANSWERS);

const PLAN: PlanResult = {
  steps: [
    {
      level: "automation",
      why: "Pulling new emails into one queue needs no model.",
      personChecks: false,
      tag: "No model needed",
      example: "312 new emails queued since 8 a.m.",
      icon: "mail",
      alternatives: [{ level: "none", tradeoff: "Free, but someone triages the shared inbox by hand." }],
      factors: [
        { label: "Fixed data feed", from: "task", lever: "other" },
        { label: "Already in a helpdesk app", from: "answers", lever: "hosting" },
      ],
    },
    {
      level: "automation",
      why: "Finding orders by email address is an exact lookup.",
      personChecks: false,
      tag: "Exact lookup",
      example: "3 orders found; the latest shipped on Tuesday.",
      icon: "data",
      alternatives: [{ level: "llm", tradeoff: "Could guess from the email text, but a lookup is exact." }],
      factors: [
        { label: "Exact lookup", from: "task", lever: "other" },
        { label: "Order data stays put", from: "answers", lever: "data" },
      ],
    },
    {
      level: "ml",
      why: "Sorting short emails into known topics is a cheap, mature classification job.",
      personChecks: false,
      tag: "Sort & prioritise",
      example: "Topic: late delivery · urgency: high",
      icon: "form",
      alternatives: [
        { level: "llm", tradeoff: "Handles odd emails better, at several times the cost." },
        { level: "none", tradeoff: "Agents sort by hand; slow at 3,000 a month." },
      ],
      factors: [
        { label: "Known topics", from: "task", lever: "other" },
        { label: "3,000 emails a month", from: "answers", lever: "scale" },
        { label: "Small model is enough", from: "task", lever: "modelcost" },
      ],
    },
    {
      level: "ml",
      why: "Similarity search finds likely articles; it suggests, it doesn't decide.",
      personChecks: false,
      tag: "Find & match",
      example: "Top match: “Where is my order?”",
      icon: "search",
      alternatives: [{ level: "llm", tradeoff: "Reads the whole help centre, but costs more per email." }],
      factors: [
        { label: "Search past articles", from: "task", lever: "other" },
        { label: "3,000 emails a month", from: "answers", lever: "scale" },
      ],
    },
    {
      level: "llm",
      why: "Writing a clear, friendly reply from the facts given needs a language model.",
      personChecks: true,
      tag: "Draft & personalise",
      example: "“Sorry for the wait. Your parcel is due on Thursday.”",
      icon: "edit",
      alternatives: [{ level: "none", tradeoff: "Agents write every reply; about six minutes each." }],
      factors: [
        { label: "Free-text writing", from: "task", lever: "other" },
        { label: "Agents want to edit", from: "answers", lever: "adoption" },
        { label: "EU customers", from: "answers", lever: "residency" },
      ],
    },
    {
      level: "none",
      why: "Refunds follow written policy; rules apply it exactly every time.",
      personChecks: false,
      tag: "Exact rules",
      example: "Refund approved: under $50, within 30 days.",
      icon: "calculator",
      alternatives: [{ level: "llm", tradeoff: "Reads edge cases, but shouldn't be trusted with money." }],
      factors: [
        { label: "A money decision", from: "task", lever: "other" },
        { label: "Disputes are costly", from: "answers", lever: "accuracy" },
        { label: "Needs an audit trail", from: "task", lever: "audit" },
      ],
    },
    {
      level: "none",
      why: "An agent owns what the customer is told; the draft only saves time.",
      personChecks: true,
      tag: "A person decides",
      example: "Sent by the agent with one edit.",
      icon: "quality",
      alternatives: [{ level: "automation", tradeoff: "Auto-send the simplest replies; agents still own the rest." }],
      factors: [
        { label: "Customer-facing", from: "task", lever: "other" },
        { label: "Cautious agents", from: "answers", lever: "adoption" },
        { label: "Trust matters", from: "answers", lever: "accuracy" },
      ],
    },
  ],
  factors: [
    { lever: "residency", weight: 3, from: "answers", note: "EU customers bring GDPR: models run in an EU region." },
    { lever: "accuracy", weight: 3, from: "answers", note: "A wrong reply can lose a customer, so agents approve replies." },
    { lever: "adoption", weight: 3, from: "answers", note: "Agents edit and send every reply: AI drafts, they decide." },
    { lever: "data", weight: 2, from: "answers", note: "Names and addresses are personal data, kept in your cloud." },
    { lever: "hosting", weight: 2, from: "answers", note: "Amazon Bedrock keeps the models next to your data on AWS." },
    { lever: "scale", weight: 2, from: "answers", note: "About 3,000 emails a month keeps per-email costs small." },
    { lever: "budget", weight: 2, from: "answers", note: "Room for small models, not a frontier model everywhere." },
    { lever: "modelcost", weight: 2, from: "inferred", note: "Short emails need only small models." },
    { lever: "audit", weight: 2, from: "inferred", note: "Refunds follow written rules, and every decision is logged." },
    { lever: "team", weight: 2, from: "inferred", note: "Buy the connectors; build only the prompts and the sorter." },
    { lever: "churn", weight: 1, from: "inferred", note: "Swap the drafting model without touching the workflow." },
    { lever: "hype", weight: 1, from: "inferred", note: "No paid AI add-on is needed to sort emails." },
  ],
  summary: "3 of 7 steps use a model: a sorter, a search model and a small language model. Refunds and sending stay with rules and people.",
  answersSummary: "About 3,000 emails a month, names and addresses, customers in the EU, cautious agents, on AWS.",
  sources: [],
};

const PRICE = "Example list price, check before buying";
const EMAILS = 3000;
const REPLIES = 2400; // four in five emails need a written reply
const REFUNDS = 300;

const option = (o: Partial<StackOption> & Pick<StackOption, "model" | "kind" | "when" | "hosting" | "deployment" | "build" | "why">): StackOption => ({
  runsPerMonth: EMAILS,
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
const hasty = (o: Partial<StackOption> & Pick<StackOption, "model" | "kind" | "when" | "why">): StackOption =>
  option({ hosting: "OpenAI API, US", deployment: "api", build: "custom", usdPerMillionInput: 1.25, usdPerMillionOutput: 10, ...o });
const item = (index: number, options: StackOption[], h: StackOption): StackItem => ({ index, options, recommended: 0, hasty: h });

const STACK: StackResult = {
  items: [
    item(
      0,
      [
        option({ model: "Helpdesk inbox rules + AWS Lambda", kind: "Workflow", when: "Runs for every email that arrives.", hosting: "Your helpdesk and AWS", deployment: "managed", build: "custom", why: "Moving emails into a queue is plumbing, not AI.", usdPerRunOther: 0.0001 }),
        option({ model: "Zapier", kind: "No-code workflow", when: "If no developer will own the integration.", hosting: "Zapier cloud", deployment: "saas", build: "ready", why: "Quick to set up without code; a plan fee instead of code to maintain.", usdPerMonthFixed: 69, infraNote: "Team plan" }),
      ],
      hasty({ model: "LangGraph agent on GPT-5", kind: "Agent framework", when: "Decides what to do with each email.", why: "An agent routes emails instead of a fixed rule.", inputTokens: 8000, outputTokens: 1000 })
    ),
    item(
      1,
      [
        option({ model: "Order system API lookup", kind: "Integration", when: "For every email from a known customer.", hosting: "AWS Lambda", deployment: "managed", build: "custom", why: "An exact lookup by email address; nothing to guess.", usdPerRunOther: 0.0001 }),
        option({ model: "Helpdesk's built-in store integration", kind: "Ready-made connector", when: "If your helpdesk already connects to your shop.", hosting: "Your helpdesk app", deployment: "saas", build: "ready", why: "Shows orders beside the email with no code.", priceNote: "Included in many helpdesk plans" }),
      ],
      hasty({ model: "GPT-5 reading order emails", kind: "Frontier language model", when: "Finds orders by reading past emails.", why: "Guesses from text what a lookup would know exactly.", inputTokens: 6000, outputTokens: 400 })
    ),
    item(
      2,
      [
        option({ model: "Titan embeddings + a trained classifier", kind: "Classification model", when: "Every email; retrain monthly on agents' corrections.", hosting: "Amazon Bedrock and SageMaker, EU region", deployment: "managed", build: "custom", why: "Learns your topics from past tickets; cheap and fast to run.", inputTokens: 400, usdPerMillionInput: 0.02, usdPerRunOther: 0.0002 }),
        option({ model: "Claude Haiku 4.5 as a classifier", kind: "Small language model", when: "If topics change too often to keep retraining.", hosting: "Amazon Bedrock, EU region", deployment: "managed", build: "custom", why: "No training needed, at more per email.", inputTokens: 600, outputTokens: 20, usdPerMillionInput: 1, usdPerMillionOutput: 5 }),
      ],
      hasty({ model: "GPT-5 tagging every email", kind: "Frontier language model", when: "Reads every email in full.", why: "A frontier model for a sorting job.", inputTokens: 1500, outputTokens: 200 })
    ),
    item(
      3,
      [
        option({ model: "Amazon Titan Text Embeddings V2", kind: "Search model", when: "Every email; re-index when articles change.", hosting: "Amazon Bedrock, EU region", deployment: "managed", build: "ready", why: "Finds likely articles quickly and cheaply.", inputTokens: 400, usdPerMillionInput: 0.02 }),
        option({ model: "OpenAI text-embedding-3-small", kind: "Search model", when: "If you already have an OpenAI agreement.", hosting: "OpenAI API, EU data residency", deployment: "api", build: "ready", why: "Similar quality and price; data leaves your AWS account.", inputTokens: 400, usdPerMillionInput: 0.02 }),
      ],
      hasty({ model: "Gemini 2.5 Pro with the whole help centre", kind: "Frontier language model", when: "Sends every article with every email.", hosting: "Google AI API, US", why: "No search index to build; the model reads everything.", inputTokens: 50000, outputTokens: 300 })
    ),
    item(
      4,
      [
        option({ model: "Claude Haiku 4.5", kind: "Small language model", when: "Use by default; send long complaints to a mid-size model.", hosting: "Amazon Bedrock, EU region", deployment: "managed", build: "custom", why: "Writes short, friendly replies well from the facts it is given.", runsPerMonth: REPLIES, inputTokens: 2500, outputTokens: 350, usdPerMillionInput: 1, usdPerMillionOutput: 5 }),
        option({ model: "GPT-5 mini", kind: "Small language model", when: "If the company prefers OpenAI.", hosting: "OpenAI API, EU data residency", deployment: "api", build: "custom", why: "Comparable drafts at a lower price; data leaves your AWS account.", runsPerMonth: REPLIES, inputTokens: 2500, outputTokens: 350, usdPerMillionInput: 0.25, usdPerMillionOutput: 2 }),
        option({ model: "Llama 3.3 70B (open-weight)", kind: "Open-weight language model", when: "If emails may not reach any model provider.", hosting: "Private endpoint in your AWS VPC, EU", deployment: "private", build: "custom", why: "Emails never leave your network, but the GPUs cost money idle or busy.", runsPerMonth: REPLIES, usdPerMonthFixed: 2900, infraNote: "Dedicated GPU endpoint, always on" }),
      ],
      hasty({ model: "GPT-5", kind: "Frontier language model", when: "The biggest model for every reply.", why: "A frontier model for short, routine replies.", runsPerMonth: REPLIES, inputTokens: 4000, outputTokens: 800 })
    ),
    item(
      5,
      [
        option({ model: "Refund rules in the helpdesk", kind: "Rules", when: "Every refund request; over-limit ones go to a team lead.", hosting: "Your helpdesk app", deployment: "saas", build: "ready", why: "Applies the written policy exactly, with a log.", runsPerMonth: REFUNDS, priceNote: "No extra cost" }),
        option({ model: "Refund rules in the order system", kind: "Rules", when: "If refunds are issued from the shop, not the helpdesk.", hosting: "Your order system", deployment: "saas", build: "ready", why: "Keeps the rule next to the payment.", runsPerMonth: REFUNDS, priceNote: "No extra cost" }),
      ],
      hasty({ model: "GPT-5 deciding refunds", kind: "Frontier language model", when: "Reads each request and decides.", why: "A model making money decisions it can't explain.", runsPerMonth: REFUNDS, inputTokens: 3000, outputTokens: 300 })
    ),
    item(
      6,
      [
        option({ model: "Approve-and-send in the helpdesk", kind: "Person + approval", when: "Every reply, before it reaches a customer.", hosting: "Your helpdesk app", deployment: "saas", build: "ready", why: "The agent owns what the customer is told; one click to edit or send.", runsPerMonth: REPLIES, priceNote: "No extra cost" }),
        option({ model: "Two-person check for refunds over $200", kind: "Person + checklist", when: "Only for large refunds.", hosting: "Your helpdesk app", deployment: "saas", build: "ready", why: "A second pair of eyes where money is at stake.", runsPerMonth: REFUNDS, priceNote: "No extra cost" }),
      ],
      hasty({ model: "GPT-5 auto-send agent", kind: "AI agent", when: "Sends the replies it is confident about.", why: "Takes the agent out of the loop to save time.", runsPerMonth: REPLIES, inputTokens: 3000, outputTokens: 500 })
    ),
  ],
  glue: {
    pattern: "An event-driven queue: each email flows through the steps, then waits for an agent's approval.",
    tools: "Helpdesk app, AWS Lambda, Amazon Bedrock",
    why: "Simple to run and audit; no agent framework needed.",
  },
  fixedCosts: [{ item: "Vector index for help articles", usdPerMonth: 60, why: "Stores about 400 help articles for search." }],
  compliance: [
    {
      name: "GDPR",
      applies: "EU and UK customers' names, addresses and emails are personal data.",
      action: "Process in an EU region and sign a data-processing agreement with each provider.",
      steps: [0, 1, 2, 3, 4],
      lever: "residency",
    },
    {
      name: "PCI DSS",
      applies: "Customers sometimes paste card numbers into emails.",
      action: "Mask card numbers before any model reads an email.",
      steps: [2, 3, 4],
      lever: "data",
    },
    {
      name: "Data retention policy",
      applies: "Emails and drafts end up in several systems.",
      action: "Set one retention period and delete drafts with the ticket.",
      steps: [0, 4],
      lever: "data",
    },
  ],
  summary: "Rules and a workflow handle intake, lookups and refunds; small models sort, search and draft; agents approve every reply.",
  sources: [],
};

const REPORT: ReportResult = {
  verdict: "safeguards",
  headline: "Small models sort and draft; rules handle refunds; agents decide",
  subline:
    "Use a classifier, a search model and a small language model where text must be read or written, keep refunds on written rules, and have an agent approve every reply.",
  caution: "Never let a model decide a refund or send a reply on its own.",
  nexLine: "Four of the seven steps need no model at all. Spend on AI where it reads or writes, and keep your agents in charge.",
  steps: [
    { index: 0, what: "New emails are pulled into one queue as they arrive.", review: "" },
    { index: 1, what: "The customer's recent orders are looked up by email address.", review: "" },
    { index: 2, what: "A small classifier tags each email's topic and urgency.", review: "Agents can re-tag; corrections retrain it monthly." },
    { index: 3, what: "Search suggests the help articles most likely to answer it.", review: "Suggestions go to the drafter, never straight out." },
    { index: 4, what: "A small model drafts a reply from the order details and the article.", review: "The agent edits before sending." },
    { index: 5, what: "Refunds are approved or declined by the written policy.", review: "Over-limit refunds go to a team lead." },
    { index: 6, what: "The agent edits, approves and sends the reply.", review: "The agent, for every reply." },
  ],
  dimensions: [
    { name: "Running cost", nex: "A fraction of the cost", hasty: "Several times more each month", better: "nex" },
    { name: "Build effort", nex: "A few weeks: workflow, a sorter, prompts", hasty: "Quick to demo with one agent", better: "hasty" },
    { name: "Maintenance", nex: "Monthly retrain plus prompts", hasty: "Agents and long prompts to look after", better: "nex" },
    { name: "Risk & errors", nex: "Refunds exact; replies reviewed", hasty: "Models deciding refunds and sending replies", better: "nex" },
    { name: "Data & compliance", nex: "Processed in an EU region; cards masked", hasty: "Emails sent to US APIs", better: "nex" },
    { name: "People & oversight", nex: "Agents approve every reply", hasty: "An agent sends replies on its own", better: "nex" },
    { name: "Vendor lock-in", nex: "Mostly AWS; models swappable per step", hasty: "Three providers to manage", better: "same" },
  ],
  bottomLine: "AI everywhere demos faster, but Nex's plan costs less, keeps refunds exact and EU data in the EU, and keeps agents in charge.",
  risks: [
    {
      title: "Wrong facts in replies",
      risk: "A draft can state a delivery date or policy that isn't true.",
      action: "Fill facts from the order system; the model writes the words only.",
      consider: "Show agents where each fact came from.",
    },
    {
      title: "Personal data in prompts",
      risk: "Emails carry names, addresses and sometimes card numbers.",
      action: "Mask card numbers and keep processing in an EU region.",
      consider: "Confirm GDPR terms with each provider.",
    },
    {
      title: "Over-trusting the sorter",
      risk: "A mis-tagged urgent email can wait too long.",
      action: "Send low-confidence emails to a person and track mis-tags weekly.",
      consider: "Retrain monthly on agents' corrections.",
    },
  ],
  plan: [
    { when: "Week 1", goal: "Connect and baseline", tasks: ["Connect the inbox and order system in a test account", "Measure today's reply time and resolution rate"] },
    { when: "Weeks 2–3", goal: "Pilot with one team", tasks: ["Draft replies for one product line", "Track edits per draft and wrong facts", "Check sorting accuracy on 500 emails"] },
    { when: "Week 4", goal: "Decide on rollout", tasks: ["Compare reply time and quality with the baseline", "Decide: roll out, adjust or stop"] },
  ],
  assumptions: ["About 3,000 emails a month, four in five needing a reply.", "Example list prices, not quotes.", "An up-to-date help centre of about 400 articles."],
};

// ------------------------------------------------------------------ the timeline
const nex = stackCost(STACK);
const everywhere = hastyCost(STACK);
const cap = budgetCapOf(FACTS);
const ai = PLAN.steps.filter((s) => usesModel(s.level)).length;
const answered = PLAN.factors.filter((f) => f.from === "answers").length;
const privateDrafts = STACK.items[4].options.find((o) => o.deployment === "private")!;
const times = Math.round(everywhere.total / nex.total);
const TAGLINE = "Where AI pays for itself in your business, and where it doesn’t, before a dollar is spent.";

const STEPS_PLAYED: PlayerStep[] = [
  { n: 1, title: "Tell your idea", short: "Your idea", icon: "idea", badge: "Start with the work", headline: "Answer customer emails faster, without losing the human touch.", does: ["A fictional company", "3,000 emails a month", "Customers in the EU"] },
  { n: 2, title: "Break it into sub-steps", short: "Sub-steps", icon: "form", badge: "Nex splits it up", headline: "Seven sub-steps, each judged on its own.", does: ["Intake and lookups", "Sorting and search", "Drafts, refunds, sign-off"] },
  { n: 3, title: "Answer a few questions", short: "Questions", icon: "chat", badge: "Questions for this idea", headline: "Only what Nex can’t infer: volume, budget, data, people.", does: ["Written for this idea", "Nex pre-selects", "18 factors weighed"] },
  { n: 4, title: "Where AI fits", short: "Where AI fits", icon: "scale", badge: "The lowest level that works", headline: `${ai} of ${STEPS.length} steps need a model. Refunds need none.`, does: ["No AI or automation first", "Decision factors shown", "Alternatives one click away"] },
  { n: 5, title: "Tech stack and cost", short: "Tech stack", icon: "chip", badge: "Real tools, computed cost", headline: `About ${usd(nex.total)} a month, against a ${cap ? usd(cap) : "set"} budget.`, does: ["Top 3 options per step", "Private-cloud costs included", "Compliance flagged"] },
  { n: 6, title: "The decision report", short: "Report", icon: "document", badge: "Ready to decide", headline: "A verdict, a blueprint and a plan for the first 30 days.", does: ["AI blueprint", `${times}× cheaper than AI everywhere`, "Risks to settle first"] },
];

const card = (list: string, name: string) => `ol[aria-label="${list}"] button[aria-expanded]|${name}`;
const PLAN_LIST = "Sub-steps and their level of AI";
const STACK_LIST = "Sub-steps and their tools";

const SCENES: Record<number, Scene[]> = {
  1: [
    scene("idea-type", "type", "A support lead at a fictional company describes the idea in one sentence.", "#idea", { text: IDEA }),
    scene("idea-go", "click", "Check it. Nex reads the idea and splits it into sub-steps it can judge one by one.", "button[type=submit]|Check it"),
  ],
  2: [
    scene("steps-found", "spotlight", "Nex found seven sub-steps, from collecting emails to the agent’s sign-off.", "fieldset ul"),
    scene("steps-tick", "click", "Refunds come up in many emails, so the refund policy belongs in the plan. Tick it in.", "label|Apply the refund policy"),
    scene("steps-next", "point", "Keep, drop or add steps. Then a few questions about the idea as a whole.", "button|Next: a few questions"),
  ],
  3: [
    scene("q-pick", "point", "The questions are written for this idea. Nex pre-selects the typical answer: 1,000 to 5,000 emails.", "label|1,000 to 5,000"),
    scene("q-residency", "click", "This company has customers in the EU. Pick that: it will decide where the models run.", "label|Including the EU or UK"),
    scene("q-skip", "point", "Factors that don’t fit this idea, like fairness, are never asked. Nex infers them instead.", "label|Cautious: they want to edit"),
    scene("q-done", "click", "Seven questions answered. Now Nex decides where AI fits.", "button|Find where AI fits"),
  ],
  4: [
    scene(
      "fit-weighed",
      "spotlight",
      `Nex weighed ${PLAN.factors.length} decision factors: ${answered} from the answers, ${PLAN.factors.length - answered} inferred from the idea.`,
      'section[aria-labelledby="weighed-title"]'
    ),
    scene("fit-mix", "point", `${ai} of ${STEPS.length} steps need a model. The rest are rules, a workflow or a person.`, "#fit-title"),
    scene("fit-none", "click", "Why no AI for refunds? Open the card.", card(PLAN_LIST, "Apply the refund policy")),
    scene("fit-none-why", "spotlight", "A money decision with an audit trail: written rules beat a model, every time.", "li.col-span-full [aria-label='Decision factors']", {
      setup: [card(PLAN_LIST, "Apply the refund policy")],
    }),
    scene("fit-llm", "click", "Writing a clear, friendly reply is where a language model earns its keep.", card(PLAN_LIST, "Draft a reply")),
    scene("fit-options", "point", "Every card shows Nex’s pick and up to two alternatives, with what each trades.", "li.col-span-full fieldset", {
      setup: [card(PLAN_LIST, "Draft a reply")],
    }),
  ],
  5: [
    scene("stack-total", "spotlight", `Every step gets a real tool. The total, ${usd(nex.total)} a month, is computed by the app, never guessed.`, 'section[aria-labelledby="cost-title"]'),
    scene("stack-open", "click", "Open the drafting step: three options, each costed at this volume.", card(STACK_LIST, "Draft a reply")),
    scene(
      "stack-private",
      "click",
      `Want emails never to leave your network? A private-cloud model adds its GPUs: ${usd(optionMonthly(privateDrafts))} a month.`,
      "label|Llama 3.3 70B",
      { setup: [card(STACK_LIST, "Draft a reply")] }
    ),
    scene("stack-rules", "spotlight", "Compliance that likely applies: GDPR for EU customers, card data rules, and your retention policy.", 'section[aria-labelledby="rules-title"]'),
  ],
  6: [
    scene("rep-verdict", "spotlight", "The verdict comes first: pilot, with safeguards. The reasons come from the plan, not a made-up score.", "section.card-shadow:has(#report-title)"),
    scene(
      "rep-blueprint",
      "click",
      "The AI blueprint: each step coloured by level. Pick one to see what happens, who reviews it and what it costs.",
      'ol[aria-label="Steps in the order the work flows"] button|Draft a reply'
    ),
    scene("rep-cost", "spotlight", `Same outcome, different price tag: AI everywhere would cost about ${usd(everywhere.total)} a month, ${times} times more.`, 'section[aria-labelledby="cost-title"]'),
    scene("rep-factors", "click", "The treemap shows how each factor shaped the plan. EU customers decided where the models run.", '[aria-label="Decision factors by influence"] button|Data residency'),
    scene("rep-ship", "spotlight", "Before shipping: three things to get right, each with an action.", 'section[aria-labelledby="ship-title"]'),
    scene("rep-days", "spotlight", "And a proposed first 30 days, ending in a go or no-go decision.", 'section[aria-labelledby="days-title"]'),
  ],
};

export const UNIVERSAL_DEMO: DemoExample = {
  title: { main: "AI Fit Check", sub: "a guided demo" },
  tagline: TAGLINE,
  cover: {
    icon: "mail",
    title: FIRM,
    text: "A fictional company that sells online, gets about 3,000 support emails a month and has customers in the EU. Its support lead wants AI to answer emails faster, without losing the human touch.",
  },
  endNote: `${FIRM} is fictional and every figure is an example. Costs are computed by the app from example list prices; nothing here calls a model.`,
  nexLine: `${FIRM} answers about 3,000 customer emails a month, some from the EU.`,
  idea: IDEA,
  planTitle: "Support email assistant",
  steps: STEPS,
  kept: KEPT,
  questions: QUESTIONS,
  answers: ANSWERS,
  facts: FACTS,
  plan: PLAN,
  stack: STACK,
  report: REPORT,
  questionAt: { "q-pick": 0, "q-residency": 3, "q-skip": 5, "q-done": 6 },
  stepsPlayed: STEPS_PLAYED,
  beats: beatsOf(STEPS_PLAYED, (n) => SCENES[n] ?? [], TAGLINE),
  keyStep: 4,
};
export const UNIVERSAL_SCENES = Object.values(SCENES).flat();
