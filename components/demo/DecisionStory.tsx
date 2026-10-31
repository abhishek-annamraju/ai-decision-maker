"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Nex, NexSays } from "@/components/nex/Nex";
import { Player } from "@/components/demo/Player";
import { Icon } from "@/components/ui/Icon";
import {
  DECISIONS,
  DECISION_INFO,
  GROUP_ICONS,
  STORY,
  STORY_CARDS,
  STORY_CONTEXT,
  STORY_FILES,
  STORY_GROUPS,
  STORY_IDEA,
  STORY_STEPS,
  STORY_TAGLINE,
  factorName,
  partsAfter,
  stateAfter,
  storyBeats,
  type DecisionKey,
  type Split,
  type StoryScene,
} from "@/lib/demo/decisions";
import { usd } from "@/lib/flow/cost";
import { GROUP_NAMES, type FactorGroup } from "@/lib/flow/questions";
import { LEVEL_IDS, LEVELS } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/** Each factor area's colour, from the app's tokens; the same areas as the Decision Factor Map. */
const TONE: Record<FactorGroup, string> = {
  work: "var(--foreground)",
  cost: "var(--warning)",
  data: "var(--accent-2)",
  risk: "var(--danger)",
  tech: "var(--accent)",
  people: "var(--success)",
};
const tint = (g: FactorGroup, pct: number): CSSProperties => ({ background: `color-mix(in srgb, ${TONE[g]} ${pct}%, var(--surface))` });

interface Line {
  d: string;
  g: FactorGroup;
  key: string;
}

/** What may use AI and what may not, as a bar, with both counts in words. */
function SplitBar({ s }: { s: Split }) {
  return (
    <span className="grid gap-1" role="img" aria-label={`${s.ok} ${s.okLabel} and ${s.held} ${s.heldLabel} ${s.noun}`}>
      <span aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        <span className="rounded-l-full" style={{ flex: s.ok, background: "var(--accent-2)" }} />
        <span className="min-w-2 rounded-r-full" style={{ flex: s.held, background: "var(--danger)" }} />
      </span>
      <span aria-hidden="true" className="flex justify-between gap-1 text-[0.65rem] font-semibold text-muted">
        <span>
          {s.ok} {s.okLabel}
        </span>
        <span className="inline-flex items-center gap-0.5">
          <Icon name="lock" size={10} /> {s.held} {s.heldLabel}
        </span>
      </span>
    </span>
  );
}

/**
 * One frame of the infographic: the six factor areas on top, the seven decisions below. The area in
 * play is lit; arrows run from it to the decisions it changes, dashed while its factors are read,
 * solid once the decisions update. Decided cards show their answer, why, what it was before, and
 * which areas settled it.
 */
function StoryScreen({ s }: { s: StoryScene }) {
  const step = s.step;
  const final = s.phase === "final";
  const active = final || s.phase === "intro" ? null : STORY[step - 1];
  const upTo = final ? STORY.length : s.phase === "decisions" ? step : step - 1;
  const shown = stateAfter(upTo);
  const { parts, changed: freshParts } = partsAfter(upTo);
  const priced = parts.every((p) => p.cost !== null);
  const changed = new Set<DecisionKey>(active ? (Object.keys(active.changes) as DecisionKey[]) : []);
  const root = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  // Arrows from the area in play to the decisions it changes, measured from the laid-out cards.
  useLayoutEffect(() => {
    const measure = () => {
      const r = root.current;
      if (!r || !active) return setLines([]);
      const box = r.getBoundingClientRect();
      const from = r.querySelector<HTMLElement>(`[data-group="${active.group}"]`)?.getBoundingClientRect();
      if (!from) return setLines([]);
      const x1 = from.left + from.width / 2 - box.left;
      const y1 = from.bottom - box.top;
      setLines(
        [...changed].flatMap((k) => {
          const to = r.querySelector<HTMLElement>(`[data-decision="${k}"]`)?.getBoundingClientRect();
          if (!to) return [];
          const x2 = to.left + to.width / 2 - box.left;
          const y2 = to.top - box.top - 4;
          const bend = Math.max(24, (y2 - y1) / 2);
          return [{ key: k, g: active.group, d: `M${x1} ${y1}C${x1} ${y1 + bend},${x2} ${y2 - bend},${x2} ${y2}` }];
        })
      );
    };
    measure();
    const late = setTimeout(measure, 450);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(late);
      window.removeEventListener("resize", measure);
    };
    // The scene fixes everything measured here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id]);

  const ai = shown.ai ? LEVEL_IDS.find((l) => shown.ai!.value.startsWith(LEVELS[l].name)) : undefined;

  return (
    <div ref={root} className="relative mx-auto grid w-full max-w-6xl gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div data-story="idea" className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{STORY_CONTEXT}</p>
          <h2 className="font-display text-base font-semibold leading-tight sm:text-lg">“{STORY_IDEA}”</h2>
        </div>
        {active ? (
          <p className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold" style={tint(active.group, 14)}>
            <span className="size-2 rounded-full" style={{ background: TONE[active.group] }} /> In play: {GROUP_NAMES[active.group]}
          </p>
        ) : (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold">
            <Icon name="star" size={12} /> {final ? "All six areas weighed" : "Seven decisions to make"}
          </p>
        )}
      </header>

      {/* The idea in sub-parts: each gets its own level of AI and its own cost, and the total is their sum. */}
      <div data-story="parts" className="grid gap-1.5">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>The idea, in {parts.length} sub-parts</span>
          {priced && (
            <span className="font-mono normal-case tracking-normal text-foreground">
              Total {usd(parts.reduce((t, p) => t + (p.cost ?? 0), 0))} a month
            </span>
          )}
        </p>
        <ol aria-label="Sub-parts of the idea" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {parts.map((p, i) => {
            const fresh = !final && s.phase === "decisions" && freshParts.has(i);
            return (
              <li
                key={p.name}
                aria-live="polite"
                className={clsx(
                  "grid content-start gap-1.5 rounded-xl border bg-surface px-2.5 py-2 transition duration-500 motion-reduce:transition-none",
                  fresh && "border-accent shadow-md"
                )}
              >
                <p className="text-[0.72rem] font-semibold leading-snug">
                  <span className="mr-1 text-muted tabular-nums">{i + 1}</span>
                  {p.name}
                </p>
                <p className="flex flex-wrap items-center justify-between gap-1">
                  {p.level ? (
                    <span className="inline-flex items-center gap-1 text-[0.68rem] font-semibold">
                      <span aria-hidden="true" className={clsx("grid size-4 place-items-center rounded text-white", LEVEL_CLASSES[p.level].solid)}>
                        <Icon name={LEVELS[p.level].icon} size={10} />
                      </span>
                      {LEVELS[p.level].name}
                    </span>
                  ) : (
                    <span className="rounded-full border border-dashed px-1.5 text-[0.66rem] text-muted">Level of AI?</span>
                  )}
                  {p.cost !== null && <span className="font-mono text-[0.68rem] font-semibold">{usd(p.cost)}/mo</span>}
                </p>
                {p.note && <p className="text-[0.64rem] leading-snug text-muted">{p.note}</p>}
              </li>
            );
          })}
        </ol>
      </div>

      {/* The factor areas, in the order they come in. */}
      <ol data-story="groups" aria-label="Factor areas" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        {STORY_GROUPS.map((g, i) => {
          const st = STORY.find((x) => x.group === g)!;
          const on = active?.group === g;
          const done = final || i < step - 1;
          return (
            <li
              key={g}
              data-group={g}
              className={clsx(
                "grid content-start gap-2 rounded-2xl border-2 p-3 transition duration-500 motion-reduce:transition-none",
                on ? "shadow-lg" : done ? "" : "opacity-45"
              )}
              style={{ ...tint(g, on ? 16 : done ? 7 : 3), borderColor: on ? TONE[g] : `color-mix(in srgb, ${TONE[g]} 25%, transparent)` }}
            >
              <p className="flex items-center gap-2">
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: TONE[g] }}>
                  <Icon name={GROUP_ICONS[g]} size={15} />
                </span>
                <span className="min-w-0 text-sm font-semibold leading-tight">{GROUP_NAMES[g]}</span>
                {done && !on && <Icon name="check" size={14} strokeWidth={3} className="ml-auto shrink-0" style={{ color: TONE[g] }} />}
              </p>
              <ul className="grid gap-1 text-[0.72rem]">
                {st.factors.map((f) => (
                  <li key={f.lever} className={clsx("rounded-lg bg-surface/70 px-2 leading-snug", on ? "py-1" : "py-0.5")}>
                    <span className="font-medium">{factorName(f.lever)}</span>
                    {on && <span className="block text-[0.68rem] text-muted">{f.note}</span>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>

      {/* Arrows from the area in play to what it changes. Hidden on phones, where the cards stack. */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible sm:block">
        <defs>
          {STORY_GROUPS.map((g) => (
            <marker key={g} id={`story-arrow-${g}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={TONE[g]} />
            </marker>
          ))}
        </defs>
        {lines.map((l) => (
          <path
            key={l.key}
            d={l.d}
            fill="none"
            stroke={TONE[l.g]}
            strokeWidth={s.phase === "decisions" ? 2.25 : 1.5}
            strokeDasharray={s.phase === "decisions" ? undefined : "5 5"}
            strokeOpacity={s.phase === "decisions" ? 0.9 : 0.55}
            markerEnd={`url(#story-arrow-${l.g})`}
            className={s.phase === "decisions" ? "motion-safe:animate-[story-draw_0.9s_ease-out_both]" : undefined}
            pathLength={1}
            style={s.phase === "decisions" ? { strokeDasharray: 1 } : undefined}
          />
        ))}
      </svg>

      {/* The decisions, as they stand. */}
      <ol data-story="decisions" aria-label="Decisions" className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-4 xl:grid-cols-7">
        {DECISIONS.map((k) => {
          const d = shown[k];
          const fresh = !final && s.phase === "decisions" && changed.has(k);
          const coming = !final && s.phase === "factors" && changed.has(k);
          const g = d?.by.at(-1);
          return (
            <li
              key={k}
              data-decision={k}
              aria-live="polite"
              className={clsx(
                "relative grid content-start gap-1.5 rounded-2xl border-2 bg-surface p-3 transition duration-500 motion-reduce:transition-none",
                !d && "border-dashed",
                fresh && "shadow-lg"
              )}
              style={{ borderColor: fresh || coming ? TONE[active!.group] : d ? `color-mix(in srgb, ${TONE[g!]} 35%, var(--border))` : "var(--border)" }}
            >
              {fresh && (
                <span className="absolute -top-2.5 right-2 rounded-full px-2 py-0.5 text-[0.65rem] font-bold text-white motion-safe:animate-[rise-in_0.35s_ease-out]" style={{ background: TONE[active!.group] }}>
                  Updated
                </span>
              )}
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Icon name={DECISION_INFO[k].icon} size={13} /> {DECISION_INFO[k].name}
              </p>
              {k === "ai" && (
                <span aria-hidden="true" className="flex gap-0.5">
                  {LEVEL_IDS.map((l) => (
                    <span key={l} title={LEVELS[l].name} className={clsx("h-1.5 flex-1 rounded-full", l === ai ? LEVEL_CLASSES[l].solid : "bg-surface-2")} />
                  ))}
                </span>
              )}
              {d ? (
                <>
                  <p className={clsx("text-sm font-semibold leading-snug", k === "cost" && "font-mono")}>{d.value}</p>
                  {d.split && <SplitBar s={d.split} />}
                  {fresh && d.was && <p className="text-[0.7rem] text-muted line-through">{d.was}</p>}
                  <p className="line-clamp-3 text-[0.72rem] leading-snug text-muted" title={d.why}>
                    {d.why}
                  </p>
                  <p className="mt-auto flex flex-wrap items-center gap-1 pt-1" aria-label={`Settled by ${d.by.map((x) => GROUP_NAMES[x]).join(", ")}`}>
                    {[...new Set(d.by)].map((x) => (
                      <span key={x} title={GROUP_NAMES[x]} className="size-2 rounded-full" style={{ background: TONE[x] }} />
                    ))}
                  </p>
                </>
              ) : (
                <p className="text-xs text-muted">{coming ? "About to change…" : "Not decided yet"}</p>
              )}
            </li>
          );
        })}
      </ol>

      {final && (
        <NexSays
          moment={{ emotion: "star", line: "AI only for the sub-parts that need it: none for the prices or the secret bids, and a person signs every answer." }}
          size={52}
          glow
        />
      )}
    </div>
  );
}

/** The recording's title and end cards: plain type on the stage, no chart. */
function StoryCard({ s }: { s: StoryScene }) {
  const end = s.phase === "end";
  const c = STORY_CARDS;
  return (
    <div className="absolute inset-0 grid place-items-center p-6 text-center">
      <div className="grid max-w-3xl justify-items-center gap-5 motion-safe:animate-[rise-in_0.5s_ease-out]">
        <Nex emotion={end ? "star" : "think"} size={88} />
        <p className="text-balance font-display text-3xl font-semibold leading-tight sm:text-5xl">{end ? c.end.headline : c.title.headline}</p>
        {end ? (
          <div className="grid gap-1.5">
            <p className="text-lg sm:text-2xl">
              {c.end.cta}: <span className="font-semibold text-accent">{c.end.site}</span>
            </p>
            <p className="text-sm font-semibold text-muted sm:text-base">{c.end.by}</p>
          </div>
        ) : (
          <p className="text-balance text-lg text-muted sm:text-2xl">{c.title.sub}</p>
        )}
      </div>
    </div>
  );
}

function Download({ href, label, title }: { href: string; label: string; title: string }) {
  return (
    <a
      href={href}
      download
      title={title}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border bg-surface px-3 text-sm font-semibold transition hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
    >
      <Icon name="download" size={15} />
      <span className="sr-only">Download the </span>
      {label}
      <span className="sr-only"> for LinkedIn</span>
    </a>
  );
}

/**
 * /dummy: how Nex decides, played like a video. Each step brings in one factor area, starting with the
 * work itself, and the decisions evolve as it does.
 */
export function DecisionStory({ speed }: { speed?: number }) {
  return (
    <Player
      title={
        <>
          How Nex decides <span className="font-sans text-sm font-normal text-muted">· an infographic in motion</span>
        </>
      }
      tagline={STORY_TAGLINE}
      steps={STORY_STEPS}
      beats={storyBeats(speed)}
      speed={speed}
      recording={!!speed}
      keyStep={1}
      cover={{
        icon: "idea",
        title: "How Nex decides",
        text: `One idea, “${STORY_IDEA}”, meets the decision factors one area at a time. Watch the seven decisions take shape.`,
      }}
      endNote="The company is fictional. Costs are computed by the app from example list prices."
      endActions={
        <Link href="/deltek-demo" className="inline-flex min-h-10 items-center rounded-full bg-white px-5 text-sm font-bold text-accent shadow-sm hover:bg-accent-soft">
          See the full demo
        </Link>
      }
      captionsBelow
      bare
      actions={
        <div data-story="downloads" className="flex shrink-0 gap-1.5">
          <Download href={STORY_FILES.video} label="Video" title="Download the video (MP4, 16:9) for LinkedIn" />
          <Download href={STORY_FILES.portrait} label="Video 4:5" title="Download the portrait video (MP4, 4:5) for phones" />
          <Download href={STORY_FILES.carousel} label="Carousel" title="Download the carousel (PDF) for LinkedIn" />
        </div>
      }
      renderScreen={(scene) => (scene.phase === "title" || scene.phase === "end" ? <StoryCard s={scene} /> : <StoryScreen s={scene} />)}
    />
  );
}
