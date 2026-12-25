import { Review } from "@/components/review";
import { requireAccount } from "@/lib/account";

export default async function ReviewPage({ params, searchParams }: PageProps<"/videos/[id]/review">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  return <Review key={String(show)} id={id} show={show} />;
}
