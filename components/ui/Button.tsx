"use client";

import { clsx } from "clsx";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

export function Button({
  className,
  variant = "primary",
  ...props
}: HTMLMotionProps<"button"> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  const reduce = useReducedMotion();
  const variants: Record<string, string> = {
    primary: "bg-accent text-accent-contrast hover:bg-accent/90",
    secondary: "bg-surface-2 text-foreground hover:bg-surface-2/70 border border-border",
    ghost: "text-muted hover:text-foreground hover:bg-surface",
  };
  return (
    <motion.button
      whileHover={reduce ? undefined : { scale: 1.03 }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
      className={clsx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
