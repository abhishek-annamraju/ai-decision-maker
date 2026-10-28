"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { clsx } from "clsx";
import { useHasMounted } from "@/lib/useHasMounted";

/** The main panel for each screen. Fades in on change; static when reduced motion is on. */
export function Stage({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  // Never hidden in the server HTML: the first render is visible, later screens fade in.
  const mounted = useHasMounted();
  return (
    <motion.div
      initial={reduce || !mounted ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={clsx("card-shadow rounded-2xl border bg-surface p-5 sm:p-7", className)}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
      {children}
    </p>
  );
}

export function StageTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={clsx("text-balance font-display text-xl font-semibold leading-tight sm:text-2xl", className)}>{children}</h2>;
}

export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-base text-muted">{children}</p>;
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="no-print mt-5 flex flex-wrap gap-2.5">{children}</div>;
}

/** Feedback after a commit: neutral, explanatory, never punitive. */
export function Reveal({ tone, title, children }: { tone: "good" | "ok" | "nudge"; title: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  const tones = {
    good: "border-success/40 bg-[var(--success-soft)]",
    ok: "border-accent/40 bg-accent-soft",
    nudge: "border-warning/40 bg-[var(--warning-soft)]",
  };
  return (
    <motion.div
      role="status"
      initial={reduce || !mounted ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={clsx("mt-5 grid gap-1.5 rounded-xl border p-4", tones[tone])}
    >
      <p className="font-bold">{title}</p>
      {children}
    </motion.div>
  );
}
