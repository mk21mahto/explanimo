export const sessionCookie = "explanimo_session";

/** Only a path inside the app may be opened after sign-in, never another site. */
export function safePath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  const base = "http://app.invalid";
  try {
    const url = new URL(value, base);
    const inside = url.origin === base && !url.pathname.startsWith("//") && !/^\/(api|login)(\/|$)/.test(url.pathname);
    return inside ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

/**
 * Until the Google key exists, `npm run dev` shows the sample screens without sign-in.
 * A released app never does this, and the API always asks for a session.
 */
export const samplesAreOpen = () => process.env.NODE_ENV === "development" && !process.env.GOOGLE_CLIENT_ID?.trim();
