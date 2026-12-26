import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { showVersion } from "@explanimo/shared/changes";
import { undoRequest } from "@explanimo/shared/video-rules";
import { findVideo, toVideo } from "@explanimo/shared/videos";
import { ApiError, readBody, signedIn } from "@/lib/api";

/** Shows an earlier finished version again. The newer ones stay in the list. */
export const POST = signedIn(async (request, account, { params }: RouteContext<"/api/videos/[id]/undo">) => {
  const { versionId } = await readBody(request, undoRequest);
  const video = await findVideo(account._id, (await params).id);
  if (!video) throw new ApiError("not_found");
  const shown = await showVersion(video, new ObjectId(versionId));
  if (shown.problem) throw new ApiError(shown.problem);
  return NextResponse.json({ video: toVideo(shown.video) });
});
