import { chosenIndex, hastyCost, stackCost, usd } from "@/lib/flow/cost";
import { ratingLines } from "@/lib/flow/factors";
import { budgetCapOf, factLines } from "@/lib/flow/questions";
import { levelOf, sessionFacts, type Session } from "@/lib/flow/store";
import { DEPLOYMENT_NAMES } from "@/lib/flow/schema";
import { LEVELS } from "@/lib/levels";

const VERDICT_NAMES = { pilot: "Ready to pilot", safeguards: "Pilot with safeguards", rethink: "Rethink before building", "no-ai": "No AI needed" };

/** The whole plan as Markdown, ready to paste into a doc or a ticket. */
export function planMarkdown(idea: string, s: Session): string {
  const steps = s.subSteps.filter((x) => x.chosen);
  const out = [`# ${s.title || idea}`, "", `**Idea:** ${idea}`, ""];

  const facts = sessionFacts(s);
  if (facts.length) out.push("## What we know", ...factLines(facts).map((a) => `- ${a}`), "");
  if (s.plan?.factors?.length) out.push("## Decision factors Nex weighed", ...ratingLines(s.plan.factors).map((a) => `- ${a}`), "");

  if (s.plan) {
    out.push("## Where AI fits", s.plan.summary, "");
    steps.forEach((step, i) => {
      const p = s.plan!.steps[i];
      if (!p) return;
      const level = levelOf(s, i);
      const note = level === p.level ? p.why : `Changed from Nex’s ${LEVELS[p.level].name}${s.changes[`plan:${i}`] ? `: ${s.changes[`plan:${i}`]}` : ""}.`;
      out.push(`- **${step.name}**: ${LEVELS[level].name}${p.personChecks ? " (a person checks)" : ""}. ${note}`);
    });
    out.push("");
  }

  if (s.stack) {
    const cost = stackCost(s.stack, s.toolPicks);
    out.push("## Tech stack", s.stack.summary, "");
    s.stack.items.forEach((it, i) => {
      const k = chosenIndex(it, s.toolPicks[it.index]);
      const o = it.options[k];
      const others = it.options.filter((_, j) => j !== k).map((x) => x.model);
      out.push(
        `- **${steps[it.index]?.name ?? `Step ${it.index + 1}`}**: ${o.model} (${o.kind}) on ${o.hosting}, ${DEPLOYMENT_NAMES[o.deployment] ?? o.deployment}. ${o.when} About ${usd(cost.items[i])} a month.${others.length ? ` Alternatives: ${others.join(", ")}.` : ""}`
      );
    });
    out.push("", `**How it runs together:** ${s.stack.glue.pattern} Tools: ${s.stack.glue.tools}.`);
    for (const f of s.stack.fixedCosts) out.push(`- ${f.item}: ${usd(f.usdPerMonth)} a month. ${f.why}`);
    if (s.stack.compliance?.length) {
      out.push("", "**Compliance to confirm (not legal advice):**", ...s.stack.compliance.map((c) => `- ${c.name}: ${c.applies} ${c.action}`));
    }
    const cap = budgetCapOf(facts);
    out.push(
      "",
      `**Estimated running cost:** ${usd(cost.total)} a month${cap === null ? "" : `, against a budget of up to ${usd(cap)}`}. Estimates from list prices; check before buying.`
    );
    if (s.report) {
      const r = s.report;
      const hasty = hastyCost(s.stack);
      out.push(
        "",
        `## Report: ${VERDICT_NAMES[r.verdict] ?? r.verdict}`,
        `**${r.headline}**`,
        "",
        r.subline,
        "",
        `**Biggest caution:** ${r.caution}`,
        "",
        `Running cost (estimated): Nex’s plan ${usd(cost.total)} a month; AI everywhere ${usd(hasty.total)} a month.`,
        "",
        "### Blueprint",
        ...s.stack.items.map((it) => {
          const line = r.steps.find((x) => x.index === it.index);
          return `- **${steps[it.index]?.name}**: ${line?.what ?? ""}${line?.review ? ` Review: ${line.review}` : ""}`;
        }),
        "",
        "### Nex’s plan against AI everywhere",
        "| Area | Nex’s plan | AI everywhere | Better |",
        "|---|---|---|---|",
        ...r.dimensions.map((d) => `| ${d.name} | ${d.nex} | ${d.hasty} | ${d.better === "nex" ? "Nex’s plan" : d.better === "hasty" ? "AI everywhere" : "Same"} |`),
        "",
        r.bottomLine,
        "",
        "### Before you ship",
        ...r.risks.map((x, i) => `${i + 1}. **${x.title}.** ${x.risk} Do: ${x.action}${x.consider ? ` Consider: ${x.consider}` : ""}`),
        "",
        "### Your first 30 days (proposed)",
        ...r.plan.map((p) => `- **${p.when}: ${p.goal}.** ${p.tasks.join("; ")}.`)
      );
      if (r.assumptions.length) out.push("", `_Assumptions: ${r.assumptions.join(" ")}_`);
    }
    const sources = [...(s.plan?.sources ?? []), ...s.stack.sources];
    if (sources.length) out.push("", "## Sources", ...sources.map((src) => `- [${src.title}](${src.url})`));
  }
  return out.join("\n");
}
