import { Storyboard } from "@/components/storyboard";
import { requireAccount } from "@/lib/account";

export default async function StoryboardPage({ params, searchParams }: PageProps<"/videos/[id]/storyboard">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  return <Storyboard key={String(show)} id={id} show={show} />;
}
