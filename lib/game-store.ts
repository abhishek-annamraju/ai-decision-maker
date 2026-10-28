"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Verdict } from "@/lib/engine";
import type { MeterId } from "@/lib/types";

export type MissionResult = {
  level: Verdict["level"];
  meters: Record<MeterId, number>;
};

type ResultsState = {
  /** Latest debrief per mission, so the home screen shows progress and replays can compare. */
  results: Record<string, MissionResult>;
  record: (missionId: string, result: MissionResult) => void;
};

/** Persisted per viewer; the game works the same without storage. */
export const useResultsStore = create<ResultsState>()(
  persist(
    (set) => ({
      results: {},
      record: (missionId, result) => set((s) => ({ results: { ...s.results, [missionId]: result } })),
    }),
    { name: "ai-fit-check-results" }
  )
);
