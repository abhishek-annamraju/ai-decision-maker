import type { Metadata } from "next";
import { DecisionStory } from "@/components/demo/DecisionStory";

export const metadata: Metadata = {
  title: "How Nex decides · AI Fit Check",
  description: "An infographic in motion: how the decision factors, starting with the work itself, settle whether AI is needed, which model, where it runs and who checks it.",
  robots: { index: false, follow: false },
};

/**
 * Public, with no model calls. `?speed=N` (0.5 to 4) is for screen recording: it plays N times faster,
 * opens and closes with title and end cards, and hides the controls. Without it, the page plays as scripted.
 */
export default async function DummyPage({ searchParams }: PageProps<"/dummy">) {
  const { speed } = await searchParams;
  const n = Number(Array.isArray(speed) ? speed[0] : speed);
  return <DecisionStory speed={Number.isFinite(n) && n >= 0.5 && n <= 4 ? n : undefined} />;
}
