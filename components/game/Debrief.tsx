"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Actions, Eyebrow, Stage, StageTitle } from "@/components/game/Stage";
import { Meters } from "@/components/game/Meters";
import { METERS, tierName } from "@/lib/catalog";
import { ctxOf, fitOf, meters, monthlyCost, noModelSteps, optionInsight, recommendedId, verdict } from "@/lib/engine";
import { decisionRecord } from "@/lib/record";
import type { MeterId, Mission, Run } from "@/lib/types";

interface Props {
  mission: Mission;
  run: Run;
  previous: Record<MeterId, number> | null;
  onReplay: () => void;
  onHome: () => void;
}

const VERDICT_TEXT = { ready: "text-success", workable: "text-warning", rework: "text-danger" } as const;

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="grid rounded-xl border p-3.5">
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

function Call({ what, yours, rec, why }: { what: string; yours: string; rec?: string; why?: string }) {
  return (
    <li className={clsx("grid gap-0.5 rounded-xl border border-l-4 px-3 py-2.5 text-sm", rec ? "border-l-warning" : "border-l-success")}>
      <span className="text-[0.7rem] font-bold uppercase tracking-wider text-muted">{what}</span>
      <span className="font-semibold">{yours}</span>
      {rec && <span className="font-semibold text-warning">Recommended: {rec}</span>}
      {why && <span className="text-muted">{why}</span>}
    </li>
  );
}

export function Debrief({ mission, run, previous, onReplay, onHome }: Props) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const m = meters(mission, run);
  const v = verdict(m);
  const cost = monthlyCost(mission, run);
  const ctx = ctxOf(run);
  const onTarget = mission.steps.filter((s) => {
    const f = fitOf(s, run.firstCalls[s.id] ?? s.ideal);
    return f === "ideal" || f === "acceptable";
  }).length;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(decisionRecord(mission, run));
      setCopied("done");
    } catch {
      setCopied("failed");
    }
  };

  const download = () => {
    const blob = new Blob([decisionRecord(mission, run)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ai-decision-record-${mission.id}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Stage className="debrief">
      <Eyebrow>Mission debrief · {mission.title}</Eyebrow>
      <StageTitle className={clsx("verdict", VERDICT_TEXT[v.level])}>{v.headline}</StageTitle>
      {v.weak.length > 0 && (
        <p className="mt-2 text-lg text-muted">Watch: {v.weak.map((id) => METERS.find((x) => x.id === id)!.name).join(", ")}.</p>
      )}

      <div className="mt-5 grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
        <Stat value={`${noModelSteps(mission, run)}/${mission.steps.length}`} label="steps need no model" />
        <Stat
          value={`$${cost.total.toLocaleString("en-US")}`}
          label={`est. per month (budget $${mission.budgetMonthly.toLocaleString("en-US")})`}
        />
        <Stat value={`${onTarget}/${mission.steps.length}`} label="first ladder calls on target" />
      </div>

      <div className="mt-4">
        <Meters values={m} />
        {previous && (
          <p className="mt-2 text-sm text-muted">Last run: {METERS.map((x) => `${x.name} ${previous[x.id]}`).join(" · ")}</p>
        )}
      </div>

      <blockquote className="mt-5 rounded-xl border-l-4 border-accent bg-surface-2 px-4 py-3.5 font-medium">
        {mission.lesson}
      </blockquote>

      <h3 className="mb-2 mt-6 font-bold">Your calls vs recommended</h3>
      <ul className="grid gap-1.5">
        {mission.steps.map((s) => {
          const t = run.stepTiers[s.id]!;
          return <Call key={s.id} what={s.name} yours={tierName(t)} rec={t === s.ideal ? undefined : tierName(s.ideal)} />;
        })}
        {run.answers.map((a) => {
          const card = mission.cards.find((c) => c.id === a.cardId)!;
          const option = card.options.find((o) => o.id === a.optionId)!;
          const rec = recommendedId(card, ctx);
          return (
            <Call
              key={a.cardId}
              what={card.lever}
              yours={option.label}
              rec={!rec || rec === a.optionId ? undefined : card.options.find((o) => o.id === rec)!.label}
              why={optionInsight(option, ctx)}
            />
          );
        })}
      </ul>

      <Actions>
        <Button onClick={copy}>Copy decision record</Button>
        <Button variant="secondary" onClick={download}>
          Download .md
        </Button>
        <Button variant="secondary" onClick={onReplay}>
          Replay with different choices
        </Button>
        <Button variant="ghost" onClick={onHome}>
          All missions
        </Button>
      </Actions>
      <p role="status" className="mt-3 text-sm text-muted">
        {copied === "done" && "Copied. Paste it into Confluence or a doc."}
        {copied === "failed" && "Copy was blocked by the browser. Use Download instead."}
      </p>
    </Stage>
  );
}
