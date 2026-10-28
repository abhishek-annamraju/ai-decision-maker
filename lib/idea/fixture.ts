import type { AgentCall } from "@/lib/agents/pipeline";
import type { IdeaAnalysis } from "@/lib/idea/schema";

/**
 * A canned analysis for automated tests and local work without an API key. Only served when
 * AI_FIT_CHECK_FAKE_ANALYSIS=1 is set on the server, and the UI then labels the result as a test
 * fixture. Do not set that variable in production.
 */
export const FIXTURE_MODEL = "test fixture (no Claude call)";

export const FIXTURE_ANALYSIS: IdeaAnalysis = {
  offTopic: false,
  title: "Supplier invoice matching",
  team: "Finance operations",
  summary: "Match incoming supplier invoices to purchase orders and flag the ones that don’t line up.",
  today: [
    "About 2,000 supplier invoices arrive each month as PDFs and emails",
    "Clerks key them in and check totals against purchase orders by hand",
    "Mismatches are found late, at month-end close",
  ],
  volume: { amount: 2000, unit: "invoices / month" },
  budgetMonthly: 600,
  dataSensitivity: "confidential",
  subFeatures: [
    {
      name: "Read the invoice fields",
      detail: "Pull supplier, amounts and line items out of PDFs and scans.",
      level: "ml",
      acceptable: ["llm"],
      deterministic: false,
      humanGate: false,
      callsPerTask: 1,
      why: "Document OCR and field extraction is a mature specialist model; an LLM helps only for unusual layouts.",
    },
    {
      name: "Match to the purchase order",
      detail: "Find the PO and compare quantities and prices.",
      level: "none",
      acceptable: ["automation"],
      deterministic: true,
      humanGate: false,
      callsPerTask: 1,
      why: "Matching numbers against a record is exact logic. Rules give the same answer every time, for free.",
    },
    {
      name: "Explain each mismatch",
      detail: "Write a short note on what differs and the likely cause.",
      level: "llm",
      acceptable: [],
      deterministic: false,
      humanGate: false,
      callsPerTask: 0.15,
      why: "Turning a numeric difference into a clear note for a person is a language task, and only mismatches need it.",
    },
    {
      name: "Approve for payment",
      detail: "A finance clerk signs off before money moves.",
      level: "none",
      acceptable: [],
      deterministic: true,
      humanGate: true,
      callsPerTask: 1,
      why: "Paying money needs a named approver and an audit trail.",
    },
  ],
  watchOuts: [
    "Keep a person approving every payment, with an audit trail of what the system matched.",
    "Measure extraction accuracy on a sample of real invoices before trusting it at volume.",
  ],
  recommendation:
    "Use specialist ML to read invoices and plain rules to match them; that covers most of the value. Add an LLM only to explain the mismatches, and keep payment approval with a person.",
  lesson: "The win is reading and matching, not generating: most of this needs no language model.",
};

/**
 * A fake model caller that answers as each agent from the fixture above. It streams its JSON in a few
 * chunks, like the real model, so the pipeline's live progress is exercised too.
 */
export function fixtureCaller(delayMs = 350): AgentCall {
  const a = FIXTURE_ANALYSIS;
  const outputs: Record<string, unknown> = {
    intake: {
      offTopic: false,
      offTopicReason: "",
      title: a.title,
      team: a.team,
      summary: a.summary,
      today: a.today,
      volume: a.volume,
      budgetMonthly: a.budgetMonthly,
      dataSensitivity: a.dataSensitivity,
    },
    splitter: {
      subFeatures: a.subFeatures.map(({ name, detail, deterministic, humanGate, callsPerTask }) => ({
        name,
        detail,
        deterministic,
        humanGate,
        callsPerTask,
      })),
    },
    planner: { levels: a.subFeatures.map(({ level, acceptable, why }, index) => ({ index, level, acceptable, why })) },
    advisor: { recommendation: a.recommendation, watchOuts: a.watchOuts, lesson: a.lesson },
  };
  return async (spec, _user, onText) => {
    const json = JSON.stringify(outputs[spec.id]);
    const chunks = 4;
    for (let i = 1; i <= chunks; i++) {
      await new Promise((r) => setTimeout(r, delayMs));
      onText?.(json.slice(0, Math.ceil((json.length * i) / chunks)));
    }
    return { output: spec.schema.parse(JSON.parse(json)) as never, model: FIXTURE_MODEL };
  };
}
