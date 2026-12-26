import { NextResponse } from "next/server";
import { failJob, findVersion } from "@explanimo/shared/storyboards";
import { openClaims, versionProblems, videoRequest } from "@explanimo/shared/version-rules";
import { startVideo } from "@explanimo/shared/video-jobs";
import { ApiError, readBody, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";
import { startWorker } from "@/lib/worker";

/** Approves the storyboard and starts the job that makes the video. After a failed or cancelled try, it starts another one. */
export const POST = signedIn(async (request, account, { params }: RouteContext<"/api/versions/[id]/create-video">) => {
  const { saveNumber, continueWithOpenClaims } = await readBody(request, videoRequest);
  const found = await findVersion(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  const { version } = found;
  // An old tab must not approve a text that nobody has seen there.
  if (version.saveNumber !== saveNumber) throw new ApiError("save_conflict");
  if (version.state !== "locked") {
    if (versionProblems(version.scenes).length) throw new ApiError("too_long");
    if (openClaims(version).length && !continueWithOpenClaims) throw new ApiError("claims_open");
  }
  const started = await startVideo(version, saveNumber);
  if (!started) throw new ApiError("save_conflict");
  if (started.isNew) {
    try {
      startWorker(started.job._id.toHexString());
    } catch (error) {
      // Nobody would work on this job.
      await failJob(started.job._id, { code: "internal" });
      throw error;
    }
  }
  return NextResponse.json({ job: toJob(started.job) }, { status: 202 });
});
