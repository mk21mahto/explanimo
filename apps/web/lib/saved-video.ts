import "server-only";
import { notFound, redirect } from "next/navigation";
import { currentVersion } from "@explanimo/shared/storyboards";
import { findVideo } from "@explanimo/shared/videos";
import { accountRecord } from "./account";
import { savedLink } from "./video";

/** Ids from the database have 24 letters and digits. The samples have short names. */
export const isSaved = (id: string) => /^[0-9a-f]{24}$/.test(id);

/** The person's own video and the version on screen. A page that does not fit its status opens the right one. */
export async function openSaved(id: string, page: "storyboard" | "creating" | "review") {
  const account = await accountRecord();
  const video = account && (await findVideo(account._id, id));
  if (!video) notFound();
  const link = savedLink({ id, status: video.status });
  if (video.status === "idea" ? page !== "storyboard" : link !== `/videos/${id}/${page}`) redirect(link);
  return { video, version: await currentVersion(video) };
}
