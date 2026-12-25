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
  not_allowed: [403, "Explanimo is not open to this email.", false],
  wrong_origin: [403, "This request came from another site.", false],
  email_taken: [409, "This email already has an account. Log in instead.", false],
  too_many_tries: [429, "Too many tries. Please wait a few minutes.", true],
  internal: [500, "Something went wrong on our side. Please try again.", true],
} as const;

export class ApiError extends Error {
  code: keyof typeof errors;
  details: { field?: string; resetsAt?: string };
  constructor(code: keyof typeof errors, details: ApiError["details"] = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

function errorAnswer({ code, details }: ApiError) {
  const [status, message, canRetry] = errors[code];
  return NextResponse.json({ error: { code, message, canRetry, ...details } }, { status });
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
