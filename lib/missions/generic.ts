import type { Card, Ctx } from "@/lib/types";

/**
 * A lever deck that fits any idea, used for ideas a visitor types in. Cards adapt to the situation the
 * same way the authored missions do: the data sensitivity (set from the intake agent's brief as a starting
 * flag) decides what hosting is allowed and whether residency comes up, and the rungs the player chose
 * decide whether model, quality and hosting questions appear at all.
 */

type Sensitivity = "public" | "confidential" | "personal" | "regulated";

const sensitivity = (ctx: Ctx) => (ctx.flags.sensitivity as Sensitivity | undefined) ?? "confidential";
const anyModel = (ctx: Ctx) => Object.values(ctx.stepTiers).some((t) => t === "ml" || t === "llm" || t === "agent");
const genAI = (ctx: Ctx) => Object.values(ctx.stepTiers).some((t) => t === "llm" || t === "agent");
const selfHosted = (ctx: Ctx) => ctx.build.env === "private";
const onlyOpen = (ctx: Ctx) => (selfHosted(ctx) ? "Self-hosting means open-weight models only." : null);

export function genericCards({ budgetMonthly }: { budgetMonthly: number }): Card[] {
  const addOn = Math.max(50, Math.round((budgetMonthly * 0.8) / 50) * 50);
  const pilot = Math.max(20, Math.round((budgetMonthly * 0.1) / 10) * 10);

  return [
    {
      id: "env",
      kind: "decision",
      lever: "Hosting environment",
      title: "Where will the AI run?",
      body: "Faster to start usually means less control over the data.",
      when: anyModel,
      recommended: (ctx) => (sensitivity(ctx) === "regulated" ? "govcloud" : sensitivity(ctx) === "public" ? "public" : "managed"),
      options: [
        {
          id: "public",
          label: "A public AI API",
          detail: "Sign up and call it. Live this week.",
          build: { env: "public" },
          effects: (ctx) => ({ speed: 15, risk: { public: 0, confidential: 12, personal: 18, regulated: 30 }[sensitivity(ctx)] }),
          lockedWhen: (ctx) =>
            sensitivity(ctx) === "regulated" ? "Not allowed: regulated data can’t be sent to a commercial public API." : null,
          insight: (ctx) =>
            sensitivity(ctx) === "public"
              ? "For public data this is the cheapest, fastest way to prove value."
              : "Fast, but your data now leaves your environment. Check the provider’s data terms first.",
        },
        {
          id: "managed",
          label: "Managed AI service in our own cloud account",
          detail: "e.g. AWS Bedrock, Azure AI, Google Vertex AI",
          build: { env: "managed" },
          effects: (ctx) => ({ speed: 8, risk: sensitivity(ctx) === "regulated" ? 12 : -8 }),
          insight: (ctx) =>
            sensitivity(ctx) === "regulated"
              ? "Possible, but you must prove the environment meets your obligations. A dedicated region keeps audits simple."
              : "Data stays inside your cloud account and existing contracts. The usual enterprise default.",
        },
        {
          id: "govcloud",
          label: "A government or sovereign cloud region",
          detail: "Built for regulated data. Fewer models, higher fixed cost.",
          build: { env: "govcloud" },
          effects: (ctx) => ({ speed: -10, risk: sensitivity(ctx) === "regulated" ? -15 : -4 }),
          insight: (ctx) =>
            sensitivity(ctx) === "regulated"
              ? "The clean answer for regulated data: you pay more and get fewer models, but audits become simple."
              : "Safe, but you pay regulated-cloud prices for data that doesn’t need it.",
        },
        {
          id: "private",
          label: "Self-host an open-weight model in our private cloud",
          detail: "Full control. We run the GPUs, upgrades and patches.",
          build: { env: "private", model: "open" },
          effects: { speed: -15, risk: -10 },
          insight: "Maximum control, maximum ownership. A team now runs GPUs, upgrades and security patches.",
        },
      ],
    },
    {
      id: "geo",
      kind: "decision",
      lever: "Geopolitics & data residency",
      title: "Where is the data processed, and whose models do we use?",
      body: "Customers and regulators increasingly ask both questions.",
      when: (ctx) => anyModel(ctx) && (sensitivity(ctx) === "regulated" || sensitivity(ctx) === "personal"),
      recommended: "in-region",
      options: [
        {
          id: "in-region",
          label: "Process in the data’s home region, with models from an approved list",
          build: { region: "Home region", addGuardrails: ["Approved model list"] },
          effects: { risk: -10, speed: -4 },
          insight: "You can answer both questions in one sentence. That answer often decides a deal or an audit.",
        },
        {
          id: "cheapest",
          label: "Whichever region is cheapest; model origin doesn’t matter",
          build: { region: "Any region" },
          effects: { risk: 22, trust: -8 },
          insight: "Cross-border processing of personal or regulated data needs legal grounds, and some customers restrict model origin.",
        },
        {
          id: "any-open",
          label: "Any open-weight model, as long as we host it",
          build: { region: "Home region" },
          effects: { risk: 10 },
          insight: "Self-hosting answers “where”, not “which”. Model origin and licence still matter.",
        },
      ],
    },
    {
      id: "model",
      kind: "decision",
      lever: "Model size & cost",
      title: "How much model do the language steps need?",
      body: "Every cent per call multiplies by your monthly volume.",
      when: genAI,
      recommended: (ctx) => (selfHosted(ctx) ? "open" : "routed"),
      options: [
        {
          id: "small",
          label: "Small, fast model for everything",
          build: { model: "small" },
          effects: { value: -6, speed: 4 },
          lockedWhen: onlyOpen,
          insight: "Cheapest, but weaker on the hard cases. Users lose the time you meant to save.",
        },
        {
          id: "routed",
          label: "Small by default, escalate hard cases to mid-size",
          build: { model: "routed" },
          effects: { value: 4 },
          lockedWhen: onlyOpen,
          insight: "Pay more only where it’s needed. Routing is one of the biggest cost levers.",
        },
        {
          id: "frontier",
          label: "Frontier model for everything",
          build: { model: "frontier" },
          effects: { value: 7 },
          lockedWhen: (ctx) =>
            onlyOpen(ctx) ?? (ctx.build.env === "govcloud" ? "Not offered in the regulated region yet; new models arrive there later." : null),
          insight: "Best quality at several times the cost. Worth it only when cheaper models fail your quality bar.",
        },
        {
          id: "open",
          label: "Open-weight model we host",
          build: { model: "open" },
          effects: { value: 2 },
          lockedWhen: (ctx) => (!selfHosted(ctx) ? "Needs a self-hosted environment." : null),
          insight: "Very cheap per call once the GPUs run. Quality depends on how much tuning you invest.",
        },
      ],
    },
    {
      id: "quality",
      kind: "decision",
      lever: "Quality & evaluation",
      title: "How will you know the AI’s output is good enough?",
      body: "Decide the bar before you build, not after a complaint.",
      when: genAI,
      recommended: "grounded",
      options: [
        {
          id: "grounded",
          label: "Every answer cites its source; a test set is re-run before any change",
          build: { addGuardrails: ["Source citations", "Regression test set"] },
          effects: { risk: -10, trust: 10, speed: -3 },
          insight: "Grounding and traceability in one rule, and model changes become a routine check.",
        },
        {
          id: "judge",
          label: "An AI judge scores outputs; people spot-check weekly",
          build: { addGuardrails: ["AI-judge scoring + spot checks"] },
          effects: { risk: -4, trust: 4 },
          insight: "Good for tracking quality over time, but it doesn’t show users where a claim came from.",
        },
        {
          id: "users",
          label: "Users will flag problems",
          effects: { risk: 10 },
          insight: "Under time pressure people skim. Without sources, errors slip through.",
        },
      ],
    },
    {
      id: "env-rules",
      kind: "decision",
      lever: "Build vs buy",
      title: "No model in the build. Where does the logic live?",
      body: "This card only appears because you kept AI out. Notice what you didn’t have to decide.",
      when: (ctx) => !anyModel(ctx),
      recommended: "existing",
      options: [
        {
          id: "existing",
          label: "In a system we already run (rules engine, workflow tool)",
          build: { addGuardrails: ["Rules in an existing system"] },
          effects: { speed: 10, risk: -5 },
          insight: "No new platform, no model, no hosting decision. Often the fastest “AI project” is configuration.",
        },
        {
          id: "custom",
          label: "In a new custom service",
          effects: { speed: -10 },
          insight: "Full flexibility, plus a new system to maintain.",
        },
        {
          id: "sheet",
          label: "In a shared spreadsheet",
          effects: { risk: 12 },
          insight: "Spreadsheets break silently. One copied formula can be wrong for months.",
        },
      ],
    },
    {
      id: "buy",
      kind: "decision",
      lever: "Build vs buy",
      title: "A vendor offers this as an AI add-on.",
      body: `About $${addOn.toLocaleString("en-US")} a month for the whole team. The demo looks great.`,
      recommended: "pilot",
      options: [
        {
          id: "buy",
          label: "Buy it for everyone",
          build: { addOnMonthly: addOn },
          effects: { speed: 14, risk: -2 },
          insight: "Fastest, but a large fixed cost on top, and you inherit the vendor’s roadmap and model choices.",
        },
        {
          id: "build",
          label: "Build it ourselves",
          effects: { speed: -8, value: 4 },
          insight: "Fits your process exactly. You own maintenance and model upgrades.",
        },
        {
          id: "pilot",
          label: "Pilot the add-on with a small group for 60 days, then decide",
          build: { addOnMonthly: pilot },
          effects: { speed: 6, trust: 3 },
          insight: "Cheap, real evidence before committing. Build vs buy becomes a data decision.",
        },
      ],
    },
    {
      id: "spike",
      kind: "curveball",
      lever: "Cost at scale",
      title: "Curveball: it’s a hit. Usage is 3× the forecast.",
      body: "Other teams want in, and the monthly bill just jumped.",
      when: anyModel,
      recommended: "trim",
      options: [
        {
          id: "trim",
          label: "Batch the work overnight, cache repeats, skip low-value cases",
          build: { volumeMultiplier: 2, caching: true, addGuardrails: ["Batching + caching"] },
          effects: { speed: -4 },
          insight: "Results arrive a little later. Usually nobody minds, and the bill drops sharply.",
        },
        {
          id: "approve",
          label: "Approve the extra spend",
          build: { volumeMultiplier: 3 },
          effects: { value: 8 },
          insight: "More value, but the budget is now stretched. Ask whether every new use case earns it.",
        },
        {
          id: "cut",
          label: "Keep it to the original team",
          build: { volumeMultiplier: 1.2 },
          effects: { value: -6, trust: -3 },
          insight: "Protects the budget, but other teams feel left out. Plan a funded phase two.",
        },
      ],
    },
    {
      id: "people",
      kind: "people",
      lever: "Adoption & trust",
      title: "Word spreads. The team worries this is the first step to replacing them.",
      body: "What do you do?",
      recommended: "pilot",
      options: [
        {
          id: "pilot",
          label: "Pilot with volunteers who set the quality bar; show what changes for them",
          build: { addGuardrails: ["User-led pilot"] },
          effects: { trust: 20, speed: -4 },
          insight: "People trust what their peers shaped. The team becomes the owners, not the subjects.",
        },
        {
          id: "mandate",
          label: "Mandate it for everyone next month",
          effects: { trust: -22, speed: 10, value: 4 },
          insight: "Fast on paper. In practice people work around tools they didn’t ask for, and adoption stalls.",
        },
        {
          id: "silent",
          label: "Say nothing until it’s finished",
          effects: { trust: -12 },
          insight: "Silence fills with rumours. The fear grows while you build.",
        },
      ],
    },
  ];
}
