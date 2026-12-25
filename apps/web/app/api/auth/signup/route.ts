import { signUpRequest } from "@explanimo/shared/account-rules";
import { createAccount, isAllowed } from "@explanimo/shared/accounts";
import { ApiError, open, readBody } from "@/lib/api";
import { answerWithSession, limitTries } from "@/lib/sign-in";

/** Creates an account for an email on the allowed list, and signs it in. */
export const POST = open(async (request) => {
  const details = await readBody(request, signUpRequest);
  await limitTries(request, details.email);
  if (!isAllowed(details.email)) throw new ApiError("not_allowed");
  const account = await createAccount(details);
  if (!account) throw new ApiError("email_taken");
  return answerWithSession(request, account, 201);
});
