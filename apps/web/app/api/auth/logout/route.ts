import { NextResponse } from "next/server";
import { endSession } from "@explanimo/shared/sessions";
import { signedIn } from "@/lib/api";
import { sessionCookie } from "@/lib/session-cookie";

/** Ends this device's session at once. Other devices stay signed in. */
export const POST = signedIn(async (request) => {
  await endSession(request.cookies.get(sessionCookie)?.value);
  const answer = new NextResponse(null, { status: 204 });
  answer.cookies.delete(sessionCookie);
  return answer;
});
