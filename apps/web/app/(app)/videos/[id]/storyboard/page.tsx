import { notFound, redirect } from "next/navigation";
import { currentVersion, latestJob, toVersion } from "@explanimo/shared/storyboards";
import { findVideo } from "@explanimo/shared/videos";
import { SavedStoryboard } from "@/components/saved-storyboard";
import { Storyboard } from "@/components/storyboard";
import { Writing } from "@/components/writing";
import { accountRecord, requireAccount } from "@/lib/account";
import { toJob } from "@/lib/jobs";

export default async function StoryboardPage({ params, searchParams }: PageProps<"/videos/[id]/storyboard">) {
  await requireAccount();
  const { id } = await params;
  const { show } = await searchParams;

  // Ids from the database have 24 letters and digits. The samples have short names.
  if (/^[0-9a-f]{24}$/.test(id)) {
    const account = await accountRecord();
    const video = account && (await findVideo(account._id, id));
    if (!video) notFound();
    if (video.status === "idea") {
      const job = await latestJob(video._id);
      if (!job || job.state === "done") redirect(`/videos/${id}/idea`);
      return <Writing key={job._id.toHexString()} videoId={id} title={video.title} job={toJob(job)} />;
    }
    const version = await currentVersion(video);
    if (!version) notFound();
    return <SavedStoryboard key={version._id.toHexString()} title={video.title} version={toVersion(version)} />;
  }
  return <Storyboard key={String(show)} id={id} show={show} />;
}
