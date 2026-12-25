import { NextResponse, type NextRequest } from "next/server";
import { beginSignIn, googleIsSetUp } from "@explanimo/services/google";
import { logError } from "@/lib/api";
import { appOrigin } from "@/lib/origin";
import { safePath } from "@/lib/session-cookie";
import { attemptCookie, attemptOptions, callbackPath } from "@/lib/sign-in";

/** Sends the browser to Google's sign-in page. */
export async function GET(request: NextRequest) {
  const origin = appOrigin(request);
  if (!googleIsSetUp()) return NextResponse.redirect(`${origin}/login?show=not-set-up`);
  try {
    const { url, attempt } = await beginSignIn(origin + callbackPath);
    const query = request.nextUrl.searchParams;
    const answer = NextResponse.redirect(url);
    answer.cookies.set(attemptCookie, JSON.stringify({
      ...attempt,
      next: safePath(query.get("next")),
      timeZone: query.get("timeZone")?.slice(0, 100) || "UTC",
    }), attemptOptions(origin));
    answer.headers.set("Cache-Control", "no-store");
    return answer;
  } catch (error) {
    logError("Starting Google sign-in", error);
    return NextResponse.redirect(`${origin}/login?show=failed`);
  }
}
