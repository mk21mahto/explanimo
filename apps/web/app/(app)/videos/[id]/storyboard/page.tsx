import { notFound, redirect } from "next/navigation";
import { finishedBefore, latestJob, toVersion } from "@explanimo/shared/storyboards";
import { SavedStoryboard } from "@/components/saved-storyboard";
import { Storyboard } from "@/components/storyboard";
import { Writing } from "@/components/writing";
import { requireAccount } from "@/lib/account";
import { toJob } from "@/lib/jobs";
import { isSaved, openSaved } from "@/lib/saved-video";

export default async function StoryboardPage({ params, searchParams }: PageProps<"/videos/[id]/storyboard">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  if (!isSaved(id)) return <Storyboard key={String(show)} id={id} show={show} />;

  const { video, version } = await openSaved(id, "storyboard");
  if (video.status === "idea") {
    const job = await latestJob(video._id);
    if (!job || job.state === "done") redirect(`/videos/${id}/idea`);
    return <Writing key={job._id.toHexString()} videoId={id} title={video.title} job={toJob(job)} />;
  }
  if (!version) notFound();
  const finished = await finishedBefore(version);
  return <SavedStoryboard key={version._id.toHexString()} videoId={id} title={video.title} version={toVersion(version)} finishedId={finished?._id.toHexString()} />;
}
