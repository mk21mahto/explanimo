import { NextResponse } from "next/server";
import { findVersion, lockVersion, toVersion } from "@explanimo/shared/storyboards";
import { openClaims, versionProblems, videoRequest } from "@explanimo/shared/version-rules";
import { ApiError, readBody, signedIn } from "@/lib/api";

/** Approves the storyboard. The job that makes the video starts here too, once the video step is built. */
export const POST = signedIn(async (request, account, { params }: RouteContext<"/api/versions/[id]/create-video">) => {
  const { saveNumber, continueWithOpenClaims } = await readBody(request, videoRequest);
  const found = await findVersion(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  let { version } = found;
  // An old tab must not read "Approved" above a text that nobody approved.
  if (version.saveNumber !== saveNumber) throw new ApiError("save_conflict");
  if (version.state !== "locked") {
    if (versionProblems(version.scenes).length) throw new ApiError("too_long");
    if (openClaims(version).length && !continueWithOpenClaims) throw new ApiError("claims_open");
    // A second press at the same moment finds the version already locked.
    const newest = (await lockVersion(version, saveNumber)) ?? (await findVersion(account._id, version._id.toHexString()))?.version;
    if (newest?.state !== "locked") throw new ApiError("save_conflict");
    version = newest;
  }
  return NextResponse.json({ version: toVersion(version) });
});
