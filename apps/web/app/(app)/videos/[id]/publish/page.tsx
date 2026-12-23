import { Publish } from "@/components/publish";

export default async function PublishPage({ params, searchParams }: PageProps<"/videos/[id]/publish">) {
  const { id } = await params;
  const { show } = await searchParams;
  return <Publish key={String(show)} id={id} show={show} />;
}
