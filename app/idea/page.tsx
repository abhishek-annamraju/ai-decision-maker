import { IdeaRun } from "@/components/idea/IdeaRun";

export const metadata = { title: "Your idea · AI Fit Check" };

export default async function IdeaPage({ searchParams }: PageProps<"/idea">) {
  const { q } = await searchParams;
  return <IdeaRun idea={typeof q === "string" ? q.trim() : ""} />;
}
