import { NextResponse, type NextRequest } from "next/server";
import { confirmSignIn } from "@explanimo/services/google";
import { accountForSignIn } from "@explanimo/shared/accounts";
import { deviceName, endSession, sessionSeconds, startSession } from "@explanimo/shared/sessions";
import { logError } from "@/lib/api";
import { appOrigin } from "@/lib/origin";
import { safePath, sessionCookie } from "@/lib/session-cookie";
import { attemptCookie, attemptOptions, callbackPath, readAttempt } from "@/lib/sign-in";

/** Google sends the browser back here. A good answer becomes a session. */
export async function GET(request: NextRequest) {
  const origin = appOrigin(request);
  const goTo = (path: string) => {
    const answer = NextResponse.redirect(origin + path);
    // An attempt works once, whatever its result.
    answer.cookies.set(attemptCookie, "", { ...attemptOptions(origin), maxAge: 0 });
    answer.headers.set("Cache-Control", "no-store");
    return answer;
  };

  const query = request.nextUrl.searchParams;
  const attempt = readAttempt(request.cookies.get(attemptCookie)?.value);
  const code = query.get("code");
  // Trying again still leads to the page the person wanted.
  const failed = `/login?show=failed&next=${encodeURIComponent(safePath(attempt?.next))}`;
  if (!attempt || !code || query.get("state") !== attempt.state) return goTo(failed);

  try {
    const person = await confirmSignIn(code, attempt, origin + callbackPath);
    const account = await accountForSignIn(person, attempt.timeZone);
    if (!account) return goTo("/login?show=no-access");

    await endSession(request.cookies.get(sessionCookie)?.value);
    const token = await startSession(account._id, deviceName(request.headers.get("user-agent")));
    const answer = goTo(safePath(attempt.next));
    answer.cookies.set(sessionCookie, token, {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "lax",
      path: "/",
      maxAge: sessionSeconds,
    });
    return answer;
  } catch (error) {
    logError("Finishing Google sign-in", error);
    return goTo(failed);
  }
}
