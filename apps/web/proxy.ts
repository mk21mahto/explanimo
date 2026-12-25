import { NextResponse, type NextRequest } from "next/server";
import { appOrigin } from "@/lib/origin";
import { samplesAreOpen, sessionCookie } from "@/lib/session-cookie";

/**
 * A quick first check: no cookie means the sign-in page, whatever the address.
 * The real check, in lib/account.ts and lib/api.ts, asks the database.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const path = pathname + search;
  if (pathname !== "/login" && !samplesAreOpen() && !request.cookies.has(sessionCookie)) {
    return NextResponse.redirect(`${appOrigin(request)}/login?next=${encodeURIComponent(path)}`);
  }
  // Tells the page its own address, so that sign-in can return to it.
  const headers = new Headers(request.headers);
  headers.set("x-explanimo-path", path);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api/|_next/static/|_next/image|icon.svg|favicon.ico).*)"] };
