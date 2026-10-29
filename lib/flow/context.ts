import { itemMonthly, usd } from "@/lib/flow/cost";
import { factLines, type Fact } from "@/lib/flow/questions";
import { CHAT_CONTEXT_MAX, type PlanResult, type StackItem } from "@/lib/flow/schema";
import { LEVELS } from "@/lib/levels";

/**
 * What Nex is told about a card when the user asks about it: the card itself, plus the user's answers,
 * so a question like "can this be cheaper?" can be answered against their budget.
 */
export function cardContext(
  step: { name: string; detail: string },
  plan: PlanResult["steps"][number],
  facts: Fact[],
  item?: StackItem
): string {
  const lines = [
    `Sub-step: ${step.name}${step.detail ? `: ${step.detail}` : ""}`,
    `Level: ${LEVELS[plan.level].name} (${LEVELS[plan.level].plain})${plan.personChecks ? ", and a person checks the result" : ""}`,
    `Why: ${plan.why}`,
    plan.example ? `Example output: ${plan.example}` : "",
  ];
  if (item) {
    lines.push(
      `Tool or model: ${item.model} (${item.kind})`,
      `Runs on: ${item.hosting}`,
      `When: ${item.when}`,
      `Why this tool: ${item.why}`,
      `Estimated cost: ${usd(itemMonthly(item))} a month (${item.priceNote})`
    );
  }
  lines.push("", "User's answers:", ...factLines(facts));
  return lines.filter((l, i) => l || i > 3).join("\n").slice(0, CHAT_CONTEXT_MAX);
}
