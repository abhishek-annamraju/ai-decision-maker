import type { Metadata } from "next";
import { DecisionStory } from "@/components/demo/DecisionStory";

export const metadata: Metadata = {
  title: "How Nex decides · AI Fit Check",
  description: "An infographic in motion: how the decision factors, starting with the work itself, settle whether AI is needed, which model, where it runs and who checks it.",
  robots: { index: false, follow: false },
};

/** Public and static: a scripted example on a fictional firm, with no model calls. */
export default function DummyPage() {
  return <DecisionStory />;
}
