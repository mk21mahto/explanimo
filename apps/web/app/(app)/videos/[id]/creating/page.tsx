import { notFound, redirect } from "next/navigation";
import { latestJob } from "@explanimo/shared/storyboards";
import { Creating } from "@/components/creating";
import { SavedCreating } from "@/components/saved-creating";
import { requireAccount } from "@/lib/account";
import { toJob } from "@/lib/jobs";
import { isSaved, openSaved } from "@/lib/saved-video";

export default async function CreatingPage({ params, searchParams }: PageProps<"/videos/[id]/creating">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;
  if (!isSaved(id)) return <Creating key={String(show)} id={id} show={show} />;

  const { video, version } = await openSaved(id, "creating");
  const job = await latestJob(video._id);
  if (!version || job?.kind !== "make_video") notFound();
  // It was cancelled or finished a moment ago.
  if (job.state === "cancelled") redirect(`/videos/${id}/storyboard`);
  if (job.state === "done" || (job.state === "failed" && version.source === "change")) redirect(`/videos/${id}/review`);
  return (
    <SavedCreating key={job._id.toHexString()} title={video.title} videoId={id} versionId={version._id.toHexString()} saveNumber={version.saveNumber}
      scenes={version.scenes} isChange={version.source === "change"} job={toJob(job)} />
  );
}
