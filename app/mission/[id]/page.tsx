import { notFound } from "next/navigation";
import { MissionGame } from "@/components/game/MissionGame";
import { MISSIONS, missionById } from "@/lib/missions";

export function generateStaticParams() {
  return MISSIONS.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: PageProps<"/mission/[id]">) {
  const { id } = await params;
  return { title: `${missionById(id)?.title ?? "Mission"} · AI Fit Check` };
}

export default async function MissionPage({ params }: PageProps<"/mission/[id]">) {
  const { id } = await params;
  // Missions hold functions (card conditions), so only the id crosses into the client component.
  if (!missionById(id)) notFound();
  return <MissionGame missionId={id} />;
}
