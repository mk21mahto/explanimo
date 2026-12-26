import { notFound } from "next/navigation";
import { finishedVersions } from "@explanimo/shared/changes";
import { latestJob } from "@explanimo/shared/storyboards";
import { Review } from "@/components/review";
import { SavedReview } from "@/components/saved-review";
import { requireAccount } from "@/lib/account";
import { reviewChat } from "@/lib/review-chat";
import { isSaved, openSaved } from "@/lib/saved-video";
import { timeAgo } from "@/lib/video";

export default async function ReviewPage({ params, searchParams }: PageProps<"/videos/[id]/review">) {
  const account = await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  if (!isSaved(id)) return <Review key={String(show)} id={id} show={show} />;

  const { video, version } = await openSaved(id, "review");
  if (!version?.result) notFound();
  const { sceneTimes, seconds } = version.result;
  const scenes = sceneTimes.map(({ sceneId, start }) => ({ id: sceneId, start, title: version.scenes.find((scene) => scene.id === sceneId)?.heading ?? "" }));
  const [versions, latest] = await Promise.all([finishedVersions(video._id), latestJob(video._id)]);
  const versionId = version._id.toHexString();
  // Only finished versions count here, so a cancelled one leaves no gap in the numbers.
  return (
    <SavedReview key={versionId} accountId={account.id} videoId={id} versionId={versionId} title={video.title} scenes={scenes} seconds={seconds}
      chat={await reviewChat(version, latest)}
      versions={versions.map(({ _id, summary, result }, i) => ({ id: _id.toHexString(), number: versions.length - i, summary, when: timeAgo(result!.renderedAt.toISOString()) }))} />
  );
}
