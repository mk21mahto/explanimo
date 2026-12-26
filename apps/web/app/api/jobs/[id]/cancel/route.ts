import { NextResponse } from "next/server";
import { findJob } from "@explanimo/shared/storyboards";
import { cancelVideo } from "@explanimo/shared/video-jobs";
import { ApiError, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";

/** Stops making a video. */
export const POST = signedIn(async (_request, account, { params }: RouteContext<"/api/jobs/[id]/cancel">) => {
  const job = await findJob(account._id, (await params).id);
  if (!job) throw new ApiError("not_found");
  const cancelled = await cancelVideo(job);
  if (!cancelled) throw new ApiError("wrong_status");
  return NextResponse.json({ job: toJob(cancelled) });
});
