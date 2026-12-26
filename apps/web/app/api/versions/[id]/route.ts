import { NextResponse } from "next/server";
import { findVersion, saveVersion } from "@explanimo/shared/storyboards";
import { versionChange, versionProblems } from "@explanimo/shared/version-rules";
import { ApiError, readBody, signedIn } from "@/lib/api";

/** Autosave. */
export const PATCH = signedIn(async (request, account, { params }: RouteContext<"/api/versions/[id]">) => {
  const change = await readBody(request, versionChange);
  const found = await findVersion(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  if (found.version.state === "locked") throw new ApiError("version_locked");
  const saved = await saveVersion(found.version, change);
  if (!saved) throw new ApiError("save_conflict");
  return NextResponse.json({ saveNumber: saved.saveNumber, estimatedSeconds: saved.estimatedSeconds, problems: versionProblems(saved.scenes) });
});
