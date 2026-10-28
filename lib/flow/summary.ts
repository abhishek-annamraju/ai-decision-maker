import { stackCost, usd } from "@/lib/flow/cost";
import { budgetCapOf, factLines } from "@/lib/flow/questions";
import { sessionFacts, type Session } from "@/lib/flow/store";
import { LEVELS } from "@/lib/levels";

/** The whole plan as Markdown, ready to paste into a doc or a ticket. */
export function planMarkdown(idea: string, s: Session): string {
  const steps = s.subSteps.filter((x) => x.chosen);
  const out = [`# ${s.title || idea}`, "", `**Idea:** ${idea}`, ""];

  const facts = sessionFacts(s);
  if (facts.length) out.push("## What we know", ...factLines(facts).map((a) => `- ${a}`), "");

  if (s.plan) {
    out.push("## Where AI fits", s.plan.summary, "");
    steps.forEach((step, i) => {
      const p = s.plan!.steps[i];
      if (!p) return;
      out.push(`- **${step.name}**: ${LEVELS[p.level].name}${p.personChecks ? " (a person checks)" : ""}. ${p.why}`);
    });
    out.push("");
  }

  if (s.stack) {
    const cost = stackCost(s.stack);
    out.push("## Tech stack", s.stack.summary, "");
    s.stack.items.forEach((it, i) => {
      out.push(
        `- **${steps[it.index]?.name ?? `Step ${it.index + 1}`}**: ${it.model} (${it.kind}) on ${it.hosting}. ${it.when} About ${usd(cost.items[i])} a month.`
      );
    });
    out.push("", `**How it runs together:** ${s.stack.glue.pattern} Tools: ${s.stack.glue.tools}.`);
    for (const f of s.stack.fixedCosts) out.push(`- ${f.item}: ${usd(f.usdPerMonth)} a month. ${f.why}`);
    const cap = budgetCapOf(facts);
    out.push(
      "",
      `**Estimated running cost:** ${usd(cost.total)} a month${cap === null ? "" : `, against a budget of up to ${usd(cap)}`}. Estimates from list prices; check before buying.`
    );
    const sources = [...(s.plan?.sources ?? []), ...s.stack.sources];
    if (sources.length) out.push("", "## Sources", ...sources.map((src) => `- [${src.title}](${src.url})`));
  }
  return out.join("\n");
}
