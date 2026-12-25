import { Idea } from "@/components/idea";
import { requireAccount } from "@/lib/account";

export default async function IdeaPage({ params, searchParams }: PageProps<"/videos/[id]/idea">) {
  await requireAccount();
  const { id } = await params;
  const { show, topic } = await searchParams;
  return <Idea key={`${show} ${topic}`} id={id} show={show} topic={typeof topic === "string" ? topic : undefined} />;
}
