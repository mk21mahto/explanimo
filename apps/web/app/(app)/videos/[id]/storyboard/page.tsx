import { Storyboard } from "@/components/storyboard";

export default async function StoryboardPage({ params, searchParams }: PageProps<"/videos/[id]/storyboard">) {
  const { id } = await params;
  const { show } = await searchParams;
  return <Storyboard key={String(show)} id={id} show={show} />;
}
