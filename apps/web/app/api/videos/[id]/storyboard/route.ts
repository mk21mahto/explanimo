import { after, NextResponse } from "next/server";
import { runStoryboardJob } from "@explanimo/services/storyboard-job";
import { startStoryboard } from "@explanimo/shared/storyboards";
import { findVideo } from "@explanimo/shared/videos";
import { ApiError, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";
import { sampleStoryboard } from "@/lib/sample-answer";

/** Starts the job that writes the storyboard for the chosen idea. It goes on after this answer was sent. */
export const POST = signedIn(async (_request, account, { params }: RouteContext<"/api/videos/[id]/storyboard">) => {
  const found = await findVideo(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  if (found.status !== "idea") throw new ApiError("wrong_status");
  const sample = await sampleStoryboard();
  const started = await startStoryboard(found);
  if (started.problem) throw new ApiError(started.problem);
  const { job, video } = started;
  after(() => runStoryboardJob({ job, video, apiKey: process.env.GEMINI_API_KEY?.trim() ?? "", ...(sample && { write: async () => sample }) }));
  return NextResponse.json({ job: toJob(job) }, { status: 202 });
});
