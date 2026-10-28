"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { METERS } from "@/lib/catalog";
import { meterStatus } from "@/lib/engine";
import { STATUS_CLASSES } from "@/lib/theme";
import { Icon } from "@/components/ui/Icon";
import type { MeterId } from "@/lib/types";

/** The five meters. A short-lived delta badge shows what the last choice changed. */
export function Meters({
  values,
  previous,
  compact = false,
  framed = true,
}: {
  values: Record<MeterId, number>;
  /** Last run's values, drawn as hollow ticks on each track (debrief comparison). */
  previous?: Record<MeterId, number> | null;
  compact?: boolean;
  /** Draw its own panel. Off when a parent section already frames it. */
  framed?: boolean;
}) {
  const reduce = useReducedMotion();
  // Track the last values seen and what changed, adjusting state during render when the values change
  // (compared by content: the parent recomputes the object every render).
  const key = METERS.map((m) => values[m.id]).join(",");
  const [seen, setSeen] = useState({ key, values, changes: {} as Partial<Record<MeterId, number>> });
  if (seen.key !== key) {
    const diff: Partial<Record<MeterId, number>> = {};
    for (const m of METERS) {
      const d = values[m.id] - seen.values[m.id];
      if (d !== 0) diff[m.id] = d;
    }
    setSeen({ key, values, changes: diff });
  }
  const changes = seen.changes;

  // Badges fade after a moment.
  useEffect(() => {
    if (Object.keys(seen.changes).length === 0) return;
    const t = setTimeout(() => setSeen((s) => ({ ...s, changes: {} })), 2200);
    return () => clearTimeout(t);
  }, [seen.changes]);

  return (
    <section
      aria-label="Meters"
      className={clsx(
        compact ? "grid grid-cols-5 gap-2" : "grid gap-3",
        !compact && framed && "rounded-2xl border bg-surface p-4"
      )}
    >
      {METERS.map((m) => {
        const v = values[m.id];
        const status = meterStatus(m.id, v);
        const s = STATUS_CLASSES[status];
        const d = changes[m.id];
        const better = d !== undefined && (m.higherIsBetter ? d > 0 : d < 0);
        return (
          <div key={m.id} title={m.help} className="grid gap-1">
            <div className={clsx("flex justify-between font-semibold", compact ? "flex-col text-xs" : "text-sm")}>
              <span className="inline-flex items-center gap-1.5">
                {!compact && <Icon name={m.id} size={15} className="text-muted" />}
                {m.name}
              </span>
              <span className="inline-flex items-center gap-2 tabular-nums">
                <AnimatePresence>
                  {!compact && d !== undefined && (
                    <motion.span
                      aria-hidden="true"
                      initial={reduce ? false : { opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className={clsx(
                        "rounded-full px-1.5 text-xs font-bold",
                        better ? "bg-[var(--success-soft)] text-success" : "bg-[var(--danger-soft)] text-danger"
                      )}
                    >
                      {d > 0 ? `+${d}` : d}
                    </motion.span>
                  )}
                </AnimatePresence>
                {v}
              </span>
            </div>
            <div
              role="meter"
              aria-label={`${m.name}${m.higherIsBetter ? "" : " (lower is better)"}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={v}
              aria-valuetext={`${v}, ${s.label}`}
              className="relative h-2 rounded-full bg-surface-2"
            >
              <div
                className={clsx(
                  "h-full origin-left rounded-full motion-safe:transition-[transform,background-color] motion-safe:duration-500",
                  s.solid
                )}
                style={{ transform: `scaleX(${v / 100})` }}
              />
              {previous && (
                <span
                  aria-hidden="true"
                  title={`Last run: ${previous[m.id]}`}
                  className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full border border-foreground/60 bg-surface"
                  style={{ left: `${previous[m.id]}%` }}
                />
              )}
            </div>
            {!compact && (
              <span className={clsx("text-right text-[0.7rem] font-bold uppercase tracking-wider", s.text)}>
                {s.label}
              </span>
            )}
          </div>
        );
      })}
    </section>
  );
}
