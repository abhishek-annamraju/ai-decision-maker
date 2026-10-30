import type { Metadata } from "next";
import { UniversalDemo } from "@/components/demo/UniversalDemo";

export const metadata: Metadata = {
  title: "AI Fit Check · a guided demo",
  description: "A guided walkthrough of AI Fit Check on one customer-support idea: where AI fits, the tech stack, its cost and the decision report.",
};

/** Public and static: a scripted example on a fictional company, with no model calls. */
export default function DemoPage() {
  return <UniversalDemo />;
}
