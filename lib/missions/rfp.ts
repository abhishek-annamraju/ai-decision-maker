import type { Ctx, Mission } from '@/lib/types';

const sensitivity = (ctx: Ctx) => ctx.flags.sensitivity as 'public' | 'confidential' | 'cui' | undefined;
const draftsWithModel = (ctx: Ctx) => ctx.stepTiers.draft === 'llm' || ctx.stepTiers.draft === 'agent';
const anyModel = (ctx: Ctx) => Object.values(ctx.stepTiers).some((t) => t === 'ml' || t === 'llm' || t === 'agent');

export const rfp: Mission = {
  id: 'rfp',
  title: 'RFP & security questionnaire answers',
  short: 'RFP answers',
  tagline: 'Proposal writers lose days digging through old answers.',
  team: 'Proposals & sales',
  persona: {
    name: 'Priya',
    role: 'Proposal manager',
    quote: 'We answer the same 120 questions every week, and we still search old files from scratch.',
  },
  today: [
    '300 questionnaires a month, about 120 questions each',
    '~6 hours per questionnaire, mostly searching past answers',
    'Some bids are for defense customers with handling rules on data',
  ],
  volume: { amount: 300, unit: 'questionnaires / month' },
  budgetMonthly: 4000,
  start: { risk: 40, speed: 55, trust: 50, value: 25 },
  lesson:
    'Only one step really needs generative AI. Search does the heavy lifting, people stay accountable, and the data rules decide where it can run before anyone picks a model.',
  steps: [
    {
      id: 'extract',
      name: 'Pull the questions out of the file',
      detail: 'Questionnaires arrive as spreadsheets, forms and the odd scanned PDF.',
      ideal: 'automation',
      acceptable: ['ml'],
      callsPerUnit: 1,
      value: 6,
      why: 'Most arrive as spreadsheets or forms, so a parsing workflow handles them. Add a model only for messy scans.',
    },
    {
      id: 'retrieve',
      name: 'Find our best past answers',
      detail: 'Writers search shared drives and old bids for something close.',
      ideal: 'ml',
      callsPerUnit: 120,
      sizeFactor: 0.1,
      value: 10,
      why: 'This is search: similarity matching over approved past answers. Cheap, fast and every result has a source.',
    },
    {
      id: 'draft',
      name: 'Draft the answer',
      detail: 'Adapt the closest past answer to this customer’s wording.',
      ideal: 'llm',
      callsPerUnit: 120,
      value: 12,
      why: 'Rewording a sourced answer for a new question is exactly what an LLM is good at, as long as it is grounded in what search found.',
    },
    {
      id: 'review',
      name: 'Review and approve',
      detail: 'A writer signs off before anything reaches the customer.',
      ideal: 'none',
      humanGate: true,
      callsPerUnit: 120,
      value: 8,
      why: 'Commitments to a customer need a named owner. Keep this a human decision; the AI makes it faster, not optional.',
    },
    {
      id: 'submit',
      name: 'Submit to the customer portal',
      detail: 'Upload the final answers before the deadline.',
      ideal: 'automation',
      callsPerUnit: 1,
      value: 4,
      why: 'Submission is irreversible and portals change. A scripted upload with a human click beats an agent improvising.',
    },
  ],
  cards: [
    {
      id: 'data',
      kind: 'scene',
      lever: 'Data sensitivity',
      title: 'A writer drops last year’s winning bid into the tool.',
      body: 'What is actually inside it?',
      options: [
        {
          id: 'public',
          label: 'Only public RFP text and our marketing copy',
          flags: { sensitivity: 'public' },
          effects: { risk: -5 },
          insight: 'Public data is the safest place to start. Most hosting options are open to you.',
        },
        {
          id: 'confidential',
          label: 'Our pricing and past-performance write-ups',
          flags: { sensitivity: 'confidential' },
          effects: { risk: 8 },
          insight: 'Confidential but not regulated. You need a provider that does not train on your data, and contract terms that say so.',
        },
        {
          id: 'cui',
          label: 'Technical details marked CUI from a defense contract',
          flags: { sensitivity: 'cui' },
          effects: { risk: 18 },
          insight: 'Controlled Unclassified Information comes with handling rules. Where this can run just got narrower, and new questions are coming.',
        },
      ],
    },
    {
      id: 'env',
      kind: 'decision',
      lever: 'Hosting environment',
      title: 'Where will the AI run?',
      body: 'Faster to start usually means less control.',
      when: anyModel,
      recommended: (ctx) => (sensitivity(ctx) === 'cui' ? 'govcloud' : sensitivity(ctx) === 'public' ? 'public' : 'managed'),
      options: [
        {
          id: 'public',
          label: 'A public AI API',
          detail: 'Sign up and call it. Live this week.',
          build: { env: 'public' },
          effects: (ctx) => ({ speed: 15, risk: sensitivity(ctx) === 'confidential' ? 15 : 0 }),
          lockedWhen: (ctx) =>
            sensitivity(ctx) === 'cui' ? 'Not allowed: CUI can’t be sent to a commercial public API.' : null,
          insight: (ctx) =>
            sensitivity(ctx) === 'confidential'
              ? 'Fast, but your pricing now leaves your cloud. Check the provider’s data terms before a single bid goes through.'
              : 'For public data this is the cheapest, fastest way to prove value.',
        },
        {
          id: 'managed',
          label: 'Managed AI service in our own cloud account',
          detail: 'e.g. AWS Bedrock, Azure AI, Google Vertex AI',
          build: { env: 'managed' },
          effects: (ctx) => ({ speed: 8, risk: sensitivity(ctx) === 'cui' ? 12 : -5 }),
          insight: (ctx) =>
            sensitivity(ctx) === 'cui'
              ? 'Possible, but you must prove this environment meets the contract’s controls. Most teams pick a government region to keep audits simple.'
              : 'Data stays inside your cloud account and existing contracts. The usual enterprise default.',
        },
        {
          id: 'govcloud',
          label: 'Government cloud region (FedRAMP-authorized)',
          detail: 'Built for government data. Fewer models, higher fixed cost.',
          build: { env: 'govcloud' },
          effects: (ctx) => ({ speed: -10, risk: sensitivity(ctx) === 'cui' ? -15 : -5 }),
          insight: (ctx) =>
            sensitivity(ctx) === 'cui'
              ? 'The clean answer for CUI. You pay more and get fewer, older models, but audits become simple.'
              : 'Safe, but you pay government-cloud prices for data that does not need it.',
        },
        {
          id: 'private',
          label: 'Self-host an open-weight model in our private cloud',
          detail: 'Full control. We run the GPUs, upgrades and patches.',
          build: { env: 'private', model: 'open' },
          effects: { speed: -15, risk: -10 },
          insight: 'Maximum control, maximum ownership. A team now has to run GPUs, upgrades and security patches.',
        },
      ],
    },
    {
      id: 'geo',
      kind: 'decision',
      lever: 'Geopolitics & sovereignty',
      title: 'The defense customer’s security team has two questions.',
      body: 'Where is our data processed? Which country does the model come from?',
      when: (ctx) => sensitivity(ctx) === 'cui',
      recommended: 'us-only',
      options: [
        {
          id: 'us-only',
          label: 'US-only processing, models from an approved list',
          build: { region: 'US government region', addGuardrails: ['Approved model list'] },
          effects: { risk: -10, speed: -5 },
          insight: 'You can answer both questions in one sentence. That answer often decides whether you stay in the bid.',
        },
        {
          id: 'cheapest',
          label: 'Whichever region is cheapest; model origin doesn’t matter',
          build: { region: 'Any region' },
          effects: { risk: 25, trust: -10 },
          insight: 'Some government customers restrict where data is processed and which countries’ models can be used. This can disqualify a bid.',
        },
        {
          id: 'any-open',
          label: 'Any open-weight model, as long as we host it',
          build: { region: 'US' },
          effects: { risk: 12 },
          insight: 'Self-hosting answers the “where”, not the “which”. Model origin and licence still matter to some customers.',
        },
      ],
    },
    {
      id: 'model',
      kind: 'decision',
      lever: 'Model size & cost',
      title: 'How much model does drafting need?',
      body: '36,000 drafts a month. Every cent per draft counts.',
      when: draftsWithModel,
      recommended: (ctx) => (ctx.build.env === 'private' ? 'open' : 'mid'),
      options: [
        {
          id: 'small',
          label: 'Small, fast model',
          build: { model: 'small' },
          effects: { value: -8, speed: 5 },
          lockedWhen: (ctx) => (ctx.build.env === 'private' ? 'Self-hosting means open-weight models only.' : null),
          insight: 'Very cheap, but drafts need heavier editing. Writers lose the time you meant to save.',
        },
        {
          id: 'mid',
          label: 'Mid-size model',
          build: { model: 'mid' },
          effects: { value: 6 },
          lockedWhen: (ctx) => (ctx.build.env === 'private' ? 'Self-hosting means open-weight models only.' : null),
          insight: 'Good drafts at a sane price. Start here and move up only if it fails your quality bar.',
        },
        {
          id: 'frontier',
          label: 'Latest frontier model',
          build: { model: 'frontier' },
          effects: { value: 10 },
          lockedWhen: (ctx) =>
            ctx.build.env === 'private'
              ? 'Self-hosting means open-weight models only.'
              : ctx.build.env === 'govcloud'
                ? 'Not offered in the government region yet; new models usually arrive there later.'
                : null,
          insight: 'Best drafts, about four times the cost. Worth it only when mid-size drafts fail your evals.',
        },
        {
          id: 'open',
          label: 'Open-weight model we host',
          build: { model: 'open' },
          effects: { value: 2 },
          lockedWhen: (ctx) => (ctx.build.env !== 'private' ? 'Needs a self-hosted environment.' : null),
          insight: 'Almost free per call once the GPUs are paid for. Quality depends on how much tuning you invest.',
        },
      ],
    },
    {
      id: 'quality',
      kind: 'decision',
      lever: 'Quality & evaluation',
      title: 'How will you know a draft is good enough?',
      body: 'A wrong answer in a bid is a promise you have to keep.',
      when: draftsWithModel,
      recommended: 'cite',
      options: [
        {
          id: 'cite',
          label: 'Every draft cites the past answer it came from. No source, no draft.',
          build: { addGuardrails: ['Source citations on every draft'] },
          effects: { risk: -10, trust: 10 },
          insight: 'Grounding and traceability in one rule. Writers can check a claim in seconds.',
        },
        {
          id: 'judge',
          label: 'An AI judge scores drafts; humans spot-check weekly',
          build: { addGuardrails: ['AI-judge scoring + weekly spot checks'] },
          effects: { risk: -5, speed: -3, trust: 4 },
          insight: 'Useful for tracking quality over time, but it doesn’t tell a writer where a claim came from. Best alongside citations.',
        },
        {
          id: 'trust-writers',
          label: 'Writers will spot problems',
          effects: { risk: 10 },
          insight: 'Under deadline pressure, people skim. Without sources, errors slip through.',
        },
      ],
    },
    {
      id: 'retire',
      kind: 'curveball',
      lever: 'Vendor & model churn',
      title: 'Curveball: your model is being retired in 6 months.',
      body: 'The provider will switch everyone to a newer version.',
      when: draftsWithModel,
      recommended: 'test-set',
      options: [
        {
          id: 'test-set',
          label: 'Keep 200 approved answers as a test set; re-run it on the new model before switching',
          build: { addGuardrails: ['Regression test set'] },
          effects: { risk: -8, speed: -3 },
          insight: 'Model changes become a routine check, not a gamble. This is what “continuous improvement” looks like in practice.',
        },
        {
          id: 'switch',
          label: 'Switch on the day and see what happens',
          effects: { risk: 18 },
          insight: 'New models change tone and facts in subtle ways. You find out from a customer.',
        },
        {
          id: 'self-host',
          label: 'Move to a self-hosted open model so this never happens again',
          build: { env: 'private', model: 'open' },
          effects: { speed: -12, risk: -3 },
          lockedWhen: (ctx) => (ctx.build.env === 'private' ? 'You already self-host.' : null),
          insight: 'You swap vendor churn for running GPUs and upgrades yourself. Sometimes right, rarely just to avoid one retirement notice.',
        },
      ],
    },
    {
      id: 'people',
      kind: 'people',
      lever: 'Adoption & trust',
      title: 'Word spreads. Writers think this is step one to replacing them.',
      body: 'Morale on the proposals team drops. What do you do?',
      recommended: 'pilot',
      options: [
        {
          id: 'pilot',
          label: 'Pilot with 2 volunteer writers who set the quality bar',
          detail: 'Show “what changes for you”: AI drafts, writers decide, saved time goes to win themes.',
          build: { addGuardrails: ['Writer-led pilot'] },
          effects: { trust: 20, speed: -4 },
          insight: 'People trust what their peers shaped. The writers become the owners, not the subjects.',
        },
        {
          id: 'mandate',
          label: 'Mandate it for every bid from next month',
          effects: { trust: -22, speed: 10, value: 4 },
          insight: 'Fast on paper. In practice people work around tools they didn’t ask for, and adoption stalls.',
        },
        {
          id: 'silent',
          label: 'Say nothing until it’s finished',
          effects: { trust: -12 },
          insight: 'Silence fills with rumours. The fear grows while you build.',
        },
      ],
    },
  ],
};
