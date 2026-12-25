import type { WithId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import { toAccount } from "@explanimo/shared/accounts";
import type { AccountRecord } from "@explanimo/shared/database";
import { deviceName, endSession, sessionSeconds, startSession } from "@explanimo/shared/sessions";
import { countTry } from "@explanimo/shared/sign-in-tries";
import { ApiError } from "./api";
import { appOrigin } from "./origin";
import { sessionCookie } from "./session-cookie";

/** The visitor's network address. Vercel sets this header itself, so a visitor cannot fake it there. */
export const visitorAddress = (request: NextRequest) => request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

export async function limitTries(request: NextRequest, email: string) {
  const until = await countTry(email, visitorAddress(request));
  if (until) throw new ApiError("too_many_tries", { resetsAt: until.toISOString() });
}

/** Starts a session on this device and answers with the account and the cookie. */
export async function answerWithSession(request: NextRequest, account: WithId<AccountRecord>, status: number) {
  await endSession(request.cookies.get(sessionCookie)?.value);
  const token = await startSession(account._id, deviceName(request.headers.get("user-agent")));
  const answer = NextResponse.json({ account: toAccount(account) }, { status });
  answer.cookies.set(sessionCookie, token, {
    httpOnly: true,
    secure: appOrigin(request).startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: sessionSeconds,
  });
  return answer;
}
