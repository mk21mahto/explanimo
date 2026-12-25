import { Creating } from "@/components/creating";
import { requireAccount } from "@/lib/account";

export default async function CreatingPage({ params, searchParams }: PageProps<"/videos/[id]/creating">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  return <Creating key={String(show)} id={id} show={show} />;
}
