import { Publish } from "@/components/publish";
import { requireAccount } from "@/lib/account";

export default async function PublishPage({ params, searchParams }: PageProps<"/videos/[id]/publish">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  return <Publish key={String(show)} id={id} show={show} />;
}
