import { NextResponse } from "next/server";
import { videoChange } from "@explanimo/shared/video-rules";
import { changeIdea, findVideo, toVideo } from "@explanimo/shared/videos";
import { ApiError, readBody, signedIn } from "@/lib/api";

export const PATCH = signedIn(async (request, account, { params }: RouteContext<"/api/videos/[id]">) => {
  const change = await readBody(request, videoChange);
  const video = await findVideo(account._id, (await params).id);
  if (!video) throw new ApiError("not_found");
  const changed = await changeIdea(video, change);
  if (!changed) throw new ApiError("wrong_status");
  return NextResponse.json({ video: toVideo(changed) });
});
