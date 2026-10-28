import { Flow } from "@/components/flow/Flow";

export const metadata = { title: "Plan your idea · AI Fit Check" };

export default async function IdeaPage({ searchParams }: PageProps<"/idea">) {
  const { q } = await searchParams;
  return <Flow idea={typeof q === "string" ? q.trim() : ""} />;
}
