import { clsx } from "clsx";
import { LEVELS, type Level } from "@/lib/levels";
import { LEVEL_CLASSES } from "@/lib/theme";

/** A level as a coloured mark plus its name, so it never relies on colour alone. */
export function LevelPill({ level, className }: { level: Level; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        LEVEL_CLASSES[level].border,
        LEVEL_CLASSES[level].soft,
        className
      )}
    >
      <span className={clsx("size-2 rounded-full", LEVEL_CLASSES[level].solid)} aria-hidden="true" />
      {LEVELS[level].name}
    </span>
  );
}
