"use client";

import { MissionGame } from "@/components/game/MissionGame";
import { missionById } from "@/lib/missions";

/** Authored missions hold functions (card conditions), so the server page passes only the id. */
export function MissionRoute({ id }: { id: string }) {
  return <MissionGame mission={missionById(id)!} />;
}
