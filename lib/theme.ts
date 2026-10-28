import type { MeterStatus, TierId } from "@/lib/types";

export type CardAccentKey = "accent" | "accent-2" | "warning" | "danger";

export const ACCENT_CLASSES: Record<
  CardAccentKey,
  { soft: string; text: string; solid: string; border: string }
> = {
  accent: {
    soft: "bg-accent-soft",
    text: "text-accent",
    solid: "bg-accent",
    border: "border-accent/30",
  },
  "accent-2": {
    soft: "bg-accent-2-soft",
    text: "text-accent-2",
    solid: "bg-accent-2",
    border: "border-accent-2/30",
  },
  warning: {
    soft: "bg-[var(--warning-soft)]",
    text: "text-warning",
    solid: "bg-warning",
    border: "border-warning/30",
  },
  danger: {
    soft: "bg-[var(--danger-soft)]",
    text: "text-danger",
    solid: "bg-danger",
    border: "border-danger/30",
  },
};

/** Static class names per ladder tier (Tailwind needs literal strings to generate them). */
export const TIER_CLASSES: Record<TierId, { solid: string; text: string; soft: string; border: string }> = {
  none: { solid: "bg-tier-none", text: "text-tier-none", soft: "bg-tier-none/10", border: "border-tier-none" },
  automation: {
    solid: "bg-tier-automation",
    text: "text-tier-automation",
    soft: "bg-tier-automation/10",
    border: "border-tier-automation",
  },
  ml: { solid: "bg-tier-ml", text: "text-tier-ml", soft: "bg-tier-ml/10", border: "border-tier-ml" },
  llm: { solid: "bg-tier-llm", text: "text-tier-llm", soft: "bg-tier-llm/10", border: "border-tier-llm" },
  agent: { solid: "bg-tier-agent", text: "text-tier-agent", soft: "bg-tier-agent/10", border: "border-tier-agent" },
};

export const STATUS_CLASSES: Record<MeterStatus, { solid: string; text: string; label: string }> = {
  good: { solid: "bg-success", text: "text-success", label: "Good" },
  watch: { solid: "bg-warning", text: "text-warning", label: "Watch" },
  bad: { solid: "bg-danger", text: "text-danger", label: "Problem" },
};
