import { NextResponse } from "next/server";
import { dismissChange, findMessage } from "@explanimo/shared/changes";
import { ApiError, signedIn } from "@/lib/api";

/** The no to a suggested change. The video stays as it is. */
export const POST = signedIn(async (_request, account, { params }: RouteContext<"/api/messages/[id]/dismiss">) => {
  const found = await findMessage(account._id, (await params).id);
  if (!found) throw new ApiError("not_found");
  if (!(await dismissChange(found.message))) throw new ApiError("wrong_status");
  return NextResponse.json({ dismissed: true });
});
