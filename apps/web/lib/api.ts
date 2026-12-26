import type { WithId } from "mongodb";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import type { AccountRecord } from "@explanimo/shared/database";
import { accountForToken } from "@explanimo/shared/sessions";
import { appOrigin } from "./origin";
import { sessionCookie } from "./session-cookie";

const errors = {
  invalid_request: [400, "Something in this request is missing or wrong.", false],
  signed_out: [401, "You are signed out. Please sign in again.", false],
  wrong_password: [401, "The email or password is not right.", false],
  account_disabled: [403, "This account is switched off.", false],
  wrong_origin: [403, "This request came from another site.", false],
  not_found: [404, "This video does not exist or was deleted.", false],
  email_taken: [409, "This email already has an account. Log in instead.", false],
  wrong_status: [409, "This does not fit the step this video is at. Load the page again.", false],
  job_running: [409, "Explanimo is still working on this video.", false],
  save_conflict: [409, "A newer version of this storyboard was saved somewhere else.", false],
  version_locked: [409, "This storyboard is approved, so it cannot be changed any more.", false],
  too_long: [422, "The video would be longer than 99 seconds. Please shorten it.", false],
  claims_open: [422, "Some claims are not checked yet.", false],
  declined: [422, "The AI did not want to make a video about this. Try other words or another topic.", false],
  too_many_tries: [429, "Too many tries. Please wait a few minutes.", true],
  service_limit: [429, "The free AI limit is used up for now.", true],
  service_down: [502, "The AI is not answering right now. Please try again in a moment.", true],
  voice_missing: [500, "The voice is not installed on this computer yet. Run “npm run voice:setup” in the project folder, then try again.", true],
  internal: [500, "Something went wrong on our side. Please try again.", true],
} as const;

export class ApiError extends Error {
  code: keyof typeof errors;
  details: { field?: string; resetsAt?: string; service?: "gemini" };
  constructor(code: keyof typeof errors, details: ApiError["details"] = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

/** What the browser sees of an error. */
export function toError({ code, details }: Pick<ApiError, "code" | "details">) {
  const [, message, canRetry] = errors[code];
  return { code, message, canRetry, ...details };
}
export type ShownError = ReturnType<typeof toError>;

function errorAnswer(error: ApiError) {
  return NextResponse.json({ error: toError(error) }, { status: errors[error.code][0] });
}

/** Browsers always name the page a change comes from, so a missing origin is refused too. */
function comesFromApp(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return true;
  return request.headers.get("origin") === appOrigin(request);
}

/** Saves what went wrong without the request itself, which could hold a key or an email address. */
export function logError(where: string, error: unknown) {
  console.error(`${where}: ${error instanceof Error ? `${error.name}: ${error.message}` : "unknown error"}`);
}

/** Wraps the two endpoints that work without sign-in: checks the origin and gives errors one shape. */
export function open<Context>(handler: (request: NextRequest, context: Context) => Promise<Response>) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    let answer: Response;
    try {
      if (!comesFromApp(request)) throw new ApiError("wrong_origin");
      answer = await handler(request, context);
    } catch (error) {
      if (!(error instanceof ApiError)) logError(`${request.method} ${request.nextUrl.pathname}`, error);
      answer = errorAnswer(error instanceof ApiError ? error : new ApiError("internal"));
    }
    answer.headers.set("Cache-Control", "no-store");
    return answer;
  };
}

/** Wraps every other endpoint, which also needs a good session. */
export function signedIn<Context>(handler: (request: NextRequest, account: WithId<AccountRecord>, context: Context) => Promise<Response>) {
  return open<Context>(async (request, context) => {
    const account = await accountForToken(request.cookies.get(sessionCookie)?.value);
    if (!account) throw new ApiError("signed_out");
    return handler(request, account, context);
  });
}

/** Reads the JSON body and checks it. The error names the first wrong field. */
export async function readBody<Schema extends z.ZodType>(request: NextRequest, schema: Schema): Promise<z.output<Schema>> {
  const body: unknown = await request.json().catch(() => undefined);
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const path = issue?.code === "unrecognized_keys" ? [...issue.path, issue.keys[0]] : issue?.path;
  const field = path?.join(".");
  throw new ApiError("invalid_request", field ? { field } : {});
}
