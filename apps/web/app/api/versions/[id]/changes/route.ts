import { after, NextResponse } from "next/server";
import { runChangeJob } from "@explanimo/services/change-job";
import { changeMessages, startChange } from "@explanimo/shared/changes";
import { findVersion } from "@explanimo/shared/storyboards";
import { chatRequest } from "@explanimo/shared/video-rules";
import { ApiError, readBody, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";
import { answeredRequests } from "@/lib/review-chat";
import { sampleChange } from "@/lib/sample-answer";

/** A wish for a finished video. The job works out a suggestion after this answer was sent, and nothing is made until the person confirms it. */
export const POST = signedIn(async (request, account, { params }: RouteContext<"/api/versions/[id]/changes">) => {
  const { text } = await readBody(request, chatRequest);
  const found = await findVersion(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  const { version, video } = found;
  if (!version.result) throw new ApiError("wrong_status");
  const [earlier, askAi] = await Promise.all([changeMessages(version), sampleChange(request)]);
  const started = await startChange(version, text);
  if (started.problem) throw new ApiError(started.problem);
  const { job } = started;
  const { scenes, claims, result } = version;
  after(() => runChangeJob({
    job, request: text, apiKey: process.env.GEMINI_API_KEY?.trim() ?? "", askAi,
    video: { topic: video.idea.topic, content: { scenes, claims }, sceneTimes: result.sceneTimes, earlier: answeredRequests(earlier) },
  }));
  return NextResponse.json({ job: toJob(job) }, { status: 202 });
});
