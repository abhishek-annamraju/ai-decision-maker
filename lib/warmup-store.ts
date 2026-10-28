"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TierId } from "@/lib/types";

type WarmupState = {
  rungPicks: Record<string, TierId>;
  costGuess: number | null;
  tradeoffPick: string | null;
  pickRung: (taskId: string, tier: TierId) => void;
  guessCost: (ratio: number) => void;
  pickTradeoff: (optionId: string | null) => void;
  reset: () => void;
};

/** Warm-up answers, kept per viewer so the journey bar remembers what's done. */
export const useWarmupStore = create<WarmupState>()(
  persist(
    (set) => ({
      rungPicks: {},
      costGuess: null,
      tradeoffPick: null,
      pickRung: (taskId, tier) => set((s) => ({ rungPicks: { ...s.rungPicks, [taskId]: tier } })),
      guessCost: (ratio) => set({ costGuess: ratio }),
      pickTradeoff: (optionId) => set({ tradeoffPick: optionId }),
      reset: () => set({ rungPicks: {}, costGuess: null, tradeoffPick: null }),
    }),
    { name: "ai-fit-check-warmup" }
  )
);
