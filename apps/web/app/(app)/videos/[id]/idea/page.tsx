import { notFound, redirect } from "next/navigation";
import { maxText } from "@explanimo/shared/video-rules";
import { latestJob } from "@explanimo/shared/storyboards";
import { findVideo, ideaMessages, toMessage, toVideo } from "@explanimo/shared/videos";
import { Idea } from "@/components/idea";
import { accountRecord, requireAccount } from "@/lib/account";

export default async function IdeaPage({ params }: PageProps<"/videos/[id]/idea">) {
  const { id: accountId, defaults } = await requireAccount();
  const { id } = await params;
  const shared = { accountId, maxText, defaultSeconds: defaults.targetSeconds };

  // Ids from the database have 24 letters and digits. Every other name is a new video.
  if (/^[0-9a-f]{24}$/.test(id)) {
    const account = await accountRecord();
    const video = account && (await findVideo(account._id, id));
    if (!video) notFound();
    // An idea that has a storyboard, or gets one right now, opens there.
    if (video.status !== "idea" || (await latestJob(video._id))?.active) redirect(`/videos/${id}/storyboard`);
    const messages = (await ideaMessages(video._id)).map(toMessage);
    return <Idea key={id} {...shared} saved={{ video: toVideo(video), messages }} />;
  }
  return <Idea key="new" {...shared} />;
}
