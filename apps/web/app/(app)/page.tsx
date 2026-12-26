import { approvedVideos } from "@explanimo/shared/storyboards";
import { listVideos, toVideo } from "@explanimo/shared/videos";
import { Dashboard } from "@/components/dashboard";
import { accountRecord, requireAccount } from "@/lib/account";

export default async function DashboardPage() {
  await requireAccount();
  const account = await accountRecord();
  const videos = account ? await listVideos(account._id, { chosen: true }) : [];
  return <Dashboard saved={videos.map(toVideo)} approved={await approvedVideos(videos)} />;
}
