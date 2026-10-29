import type { Metadata } from "next";
import { DeltekDemo } from "@/components/demo/DeltekDemo";

export const metadata: Metadata = {
  title: "AI in project management · AI Fit Check demo",
  description: "A guided walkthrough of AI Fit Check on one project-management idea: where AI fits, the tech stack, its cost and the decision report.",
};

/** Public and static: a scripted example on a fictional firm, with no model calls. */
export default function DeltekDemoPage() {
  return <DeltekDemo />;
}
