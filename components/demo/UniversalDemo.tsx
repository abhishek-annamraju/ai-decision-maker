"use client";

import { GuidedDemo } from "@/components/demo/GuidedDemo";
import { UNIVERSAL_DEMO } from "@/lib/demo/universal";

/** /demo: AI Fit Check on a customer-support idea almost any company would recognise. */
export function UniversalDemo() {
  return <GuidedDemo ex={UNIVERSAL_DEMO} />;
}
