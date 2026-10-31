import type { Metadata } from "next";
import { StoryCarousel } from "@/components/demo/StoryCarousel";

export const metadata: Metadata = {
  title: "How Nex decides · carousel · AI Fit Check",
  description: "The /dummy story as a LinkedIn carousel: should AI write your government bid?",
  robots: { index: false, follow: false },
};

/** The carousel's source: `npm run export:dummy` prints it to the PDF that /dummy offers for download. */
export default function DummyCarouselPage() {
  return <StoryCarousel />;
}
