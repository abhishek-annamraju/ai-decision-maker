"use client";

import { motion, useReducedMotion } from "framer-motion";
import { clsx } from "clsx";
import type { NexEmotion, NexMoment } from "@/lib/nex";
import { useHasMounted } from "@/lib/useHasMounted";

/**
 * Nex, the guide. Idles with a float and breathe (CSS, off under reduced motion); every expression
 * change pops in so the reaction is noticeable. Decorative by default because the speech line next to
 * it carries the meaning.
 */
export function Nex({
  emotion,
  size = 72,
  className,
  decorative = true,
}: {
  emotion: NexEmotion;
  size?: number;
  className?: string;
  decorative?: boolean;
}) {
  const reduce = useReducedMotion();
  // The first render (server + hydration) starts visible; only later expression changes pop in.
  const mounted = useHasMounted();
  return (
    <span className={clsx("nex-float relative inline-block shrink-0 select-none", className)} style={{ width: size, height: size }}>
      <span className="nex-breathe block size-full">
        <motion.img
          key={emotion}
          src={`/nex/${emotion}.webp`}
          alt={decorative ? "" : `Nex looking ${emotion}`}
          aria-hidden={decorative || undefined}
          width={size}
          height={size}
          draggable={false}
          initial={!mounted ? false : reduce ? { opacity: 0 } : { opacity: 0, scale: 0.75, rotate: -4 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, scale: [1.12, 1], rotate: 0 }}
          transition={{ duration: reduce ? 0.15 : 0.4, ease: "easeOut" }}
          className="size-full object-contain drop-shadow-[0_10px_18px_rgba(36,52,71,0.18)]"
        />
      </span>
    </span>
  );
}

/** Nex plus a speech bubble that pops in whenever the line changes. */
export function NexSays({
  moment,
  size = 72,
  className,
  glow = false,
}: {
  moment: NexMoment;
  size?: number;
  className?: string;
  /** A soft halo for milestone moments (breakdown complete, debrief). */
  glow?: boolean;
}) {
  const reduce = useReducedMotion();
  const mounted = useHasMounted();
  return (
    <div className={clsx("flex items-center gap-3", className)}>
      <span className="relative grid place-items-center">
        {glow && (
          <span
            aria-hidden="true"
            className="absolute inset-[-12%] rounded-full bg-[radial-gradient(circle,var(--accent-soft),transparent_70%)]"
          />
        )}
        <Nex emotion={moment.emotion} size={size} />
      </span>
      <motion.p
        key={moment.line}
        role="status"
        initial={!mounted ? false : reduce ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.97 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative max-w-md rounded-2xl rounded-bl-md border border-accent/25 bg-accent-soft px-4 py-2.5 text-sm font-medium leading-snug text-foreground"
      >
        <span className="sr-only">Nex says: </span>
        {moment.line}
      </motion.p>
    </div>
  );
}
