import { NextResponse } from "next/server";
import { isTooLong } from "@explanimo/shared/change-rules";
import { confirmChange, findMessage } from "@explanimo/shared/changes";
import { failJob } from "@explanimo/shared/storyboards";
import { ApiError, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";
import { startWorker } from "@/lib/worker";

/** The yes to a suggested change. It makes a new version and starts its video. */
export const POST = signedIn(async (_request, account, { params }: RouteContext<"/api/messages/[id]/confirm">) => {
  const found = await findMessage(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  const { message } = found;
  if (!message.change) throw new ApiError("wrong_status");
  if (isTooLong(message.change.seconds)) throw new ApiError("too_long");
  const started = await confirmChange(message);
  if (started.problem) throw new ApiError(started.problem);
  try {
    startWorker(started.job._id.toHexString());
  } catch (error) {
    // Nobody would work on this job.
    await failJob(started.job._id, { code: "internal" });
    throw error;
  }
  return NextResponse.json({ job: toJob(started.job) }, { status: 202 });
});
