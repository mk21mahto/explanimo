import { NextResponse } from "next/server";
import { findJob } from "@explanimo/shared/storyboards";
import { ApiError, signedIn } from "@/lib/api";
import { toJob } from "@/lib/jobs";

export const GET = signedIn(async (_request, account, { params }: RouteContext<"/api/jobs/[id]">) => {
  const job = await findJob(account._id, (await params).id);
  if (!job) throw new ApiError("not_found");
  return NextResponse.json({ job: toJob(job) });
});
