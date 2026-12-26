import { NextResponse } from "next/server";
import { newVideo } from "@explanimo/shared/video-rules";
import { createVideo, toVideo } from "@explanimo/shared/videos";
import { readBody, signedIn } from "@/lib/api";

export const POST = signedIn(async (request, account) => {
  const video = await createVideo(account, await readBody(request, newVideo));
  return NextResponse.json({ video: toVideo(video) }, { status: 201 });
});
