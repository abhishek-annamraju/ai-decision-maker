import { exactUsd, optionMonthly } from "@/lib/flow/cost";
import { factLines, type Fact } from "@/lib/flow/questions";
import { CHAT_CONTEXT_MAX, type PlanResult, type StackOption } from "@/lib/flow/schema";
import { LEVELS, type Level } from "@/lib/levels";

/**
 * What Nex is told about a card when the user asks about it: which step it is on, the card itself (the
 * level in use and the options), plus the user's answers, so "can this be cheaper?" or "switch to
 * OpenAI" can be answered against their budget and constraints.
 */
export function cardContext({
  mode,
  step,
  plan,
  level,
  facts,
  option,
  others = [],
}: {
  mode: "plan" | "stack";
  step: { name: string; detail: string };
  plan: PlanResult["steps"][number];
  level: Level;
  facts: Fact[];
  option?: StackOption;
  others?: StackOption[];
}): string {
  const lines = [
    `Mode: ${mode}`,
    `Sub-step: ${step.name}${step.detail ? `: ${step.detail}` : ""}`,
    `Level in use: ${LEVELS[level].name} (${LEVELS[level].plain})${level !== plan.level ? `; Nex recommended ${LEVELS[plan.level].name}` : ""}${plan.personChecks ? ", and a person checks the result" : ""}`,
    `Why: ${plan.why}`,
  ];
  if (plan.example) lines.push(`Example output: ${plan.example}`);
  if (plan.alternatives.length) lines.push(`Other levels: ${plan.alternatives.map((a) => `${LEVELS[a.level].name} (${a.tradeoff})`).join("; ")}`);
  if (option) {
    lines.push(
      `Tool or model in use: ${option.model} (${option.kind}) on ${option.hosting}, deployed as ${option.deployment}, ${option.build === "ready" ? "ready-made" : "custom build"}`,
      `When: ${option.when}`,
      `Why this tool: ${option.why}`,
      `Cost inputs: ${option.runsPerMonth} runs a month, ${option.inputTokens} input and ${option.outputTokens} output tokens per run, $${option.usdPerMillionInput}/$${option.usdPerMillionOutput} per million tokens, $${option.usdPerRunOther} other per run, $${option.usdPerMonthFixed} a month fixed infrastructure${option.infraNote ? ` (${option.infraNote})` : ""}`,
      `Estimated cost: ${exactUsd(optionMonthly(option))} a month (${option.priceNote})`
    );
    if (others.length) lines.push(`Other options: ${others.map((o) => `${o.model} (${exactUsd(optionMonthly(o))} a month)`).join("; ")}`);
  }
  lines.push("", "User's answers:", ...factLines(facts));
  return lines.join("\n").slice(0, CHAT_CONTEXT_MAX);
}
