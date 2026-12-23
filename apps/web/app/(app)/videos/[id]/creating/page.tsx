import { Creating } from "@/components/creating";

export default async function CreatingPage({ params, searchParams }: PageProps<"/videos/[id]/creating">) {
  const { id } = await params;
  const { show } = await searchParams;
  return <Creating key={String(show)} id={id} show={show} />;
}
