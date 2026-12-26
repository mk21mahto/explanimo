"use client";

export class Problem extends Error {
  signedOut = false;
  /** One of the API's error codes. */
  code?: string;
}

/** Sends a change to the API. What goes wrong comes back as a sentence for the screen. */
export async function send(method: "POST" | "PATCH", path: string, body: object) {
  let answer: Response;
  try {
    answer = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new Problem("Explanimo did not answer. Check your connection and try again.");
  }
  const result = await answer.json().catch(() => undefined);
  if (answer.ok && result) return result;
  if (answer.status === 401) {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
    throw Object.assign(new Problem("You are signed out. Please sign in again."), { signedOut: true });
  }
  throw Object.assign(new Problem(describe(result?.error)), { code: result?.error?.code });
}

/** An error of the API in words, with the time when trying again makes sense. */
export function describe(error?: { message: string; resetsAt?: string } | null) {
  const until = error?.resetsAt && new Date(error.resetsAt).toLocaleString([], { weekday: "long", hour: "2-digit", minute: "2-digit" });
  return `${error?.message ?? "Something went wrong. Please try again."}${until ? ` You can try again from ${until}.` : ""}`;
}
