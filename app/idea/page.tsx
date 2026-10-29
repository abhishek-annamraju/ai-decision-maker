import { Flow } from "@/components/flow/Flow";
import { HeroBackdrop } from "@/components/home/HeroBackdrop";

export const metadata = { title: "Plan your idea · AI Fit Check" };

export default async function IdeaPage({ searchParams }: PageProps<"/idea">) {
  const { q } = await searchParams;
  return (
    <>
      <HeroBackdrop variant="page" />
      <Flow idea={typeof q === "string" ? q.trim() : ""} />
    </>
  );
}
