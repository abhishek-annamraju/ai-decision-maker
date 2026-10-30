"use client";

import { GuidedDemo } from "@/components/demo/GuidedDemo";
import { DELTEK_DEMO } from "@/lib/demo/script";

/** /deltek-demo: AI Fit Check on a project-management idea Deltek's customers would recognise. */
export function DeltekDemo() {
  return <GuidedDemo ex={DELTEK_DEMO} />;
}
