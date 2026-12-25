import type { NextRequest } from "next/server";

/** The address the browser used, for example `http://localhost:3000`. */
export function appOrigin(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || request.nextUrl.protocol.replace(":", "");
  return `${protocol}://${host}`;
}
