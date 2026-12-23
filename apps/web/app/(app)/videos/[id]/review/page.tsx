import { Review } from "@/components/review";

export default async function ReviewPage({ params, searchParams }: PageProps<"/videos/[id]/review">) {
  const { id } = await params;
  const { show } = await searchParams;
  return <Review key={String(show)} id={id} show={show} />;
}
