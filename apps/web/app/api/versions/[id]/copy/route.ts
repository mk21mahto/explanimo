import { NextResponse } from "next/server";
import { copyVersion, findVersion, toVersion } from "@explanimo/shared/storyboards";
import { ApiError, signedIn } from "@/lib/api";

/** Makes an approved storyboard editable again, as a new version. */
export const POST = signedIn(async (_request, account, { params }: RouteContext<"/api/versions/[id]/copy">) => {
  const found = await findVersion(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  if (found.version.state !== "locked") throw new ApiError("wrong_status");
  if (found.video.status === "creating") throw new ApiError("job_running");
  const copy = await copyVersion(found.version);
  if (!copy) throw new ApiError("not_found");
  return NextResponse.json({ version: toVersion(copy) }, { status: 201 });
});
