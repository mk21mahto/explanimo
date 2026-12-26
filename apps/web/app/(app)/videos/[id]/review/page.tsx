import { notFound } from "next/navigation";
import { Review } from "@/components/review";
import { SavedReview } from "@/components/saved-review";
import { requireAccount } from "@/lib/account";
import { isSaved, openSaved } from "@/lib/saved-video";

export default async function ReviewPage({ params, searchParams }: PageProps<"/videos/[id]/review">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  if (!isSaved(id)) return <Review key={String(show)} id={id} show={show} />;

  const { video, version } = await openSaved(id, "review");
  if (!version?.result) notFound();
  const { sceneTimes, seconds } = version.result;
  const scenes = sceneTimes.map(({ sceneId, start }) => ({ id: sceneId, start, title: version.scenes.find((scene) => scene.id === sceneId)?.heading ?? "" }));
  return <SavedReview videoId={id} versionId={version._id.toHexString()} title={video.title} scenes={scenes} seconds={seconds} />;
}
