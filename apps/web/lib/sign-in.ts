import { z } from "zod";

export const callbackPath = "/api/auth/google/callback";
export const attemptCookie = "explanimo_sign_in";

/** The cookie that ties Google's answer to the browser that asked. It lasts 10 minutes. */
export const attemptOptions = (origin: string) => ({
  httpOnly: true,
  secure: origin.startsWith("https:"),
  sameSite: "lax" as const,
  path: "/api/auth/google",
  maxAge: 10 * 60,
});

const attempt = z.object({
  state: z.string().min(1),
  nonce: z.string().min(1),
  verifier: z.string().min(1),
  next: z.string(),
  timeZone: z.string(),
});

export function readAttempt(value: string | undefined) {
  try {
    return attempt.safeParse(JSON.parse(value ?? "")).data;
  } catch {
    return undefined;
  }
}
