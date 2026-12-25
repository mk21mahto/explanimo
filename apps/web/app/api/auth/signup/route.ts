import { signUpRequest } from "@explanimo/shared/account-rules";
import { createAccount } from "@explanimo/shared/accounts";
import { countSignUp } from "@explanimo/shared/sign-in-tries";
import { ApiError, open, readBody } from "@/lib/api";
import { answerWithSession, refuseUntil, visitorAddress } from "@/lib/sign-in";

/** Creates an account and signs it in. Any email may sign up. */
export const POST = open(async (request) => {
  const details = await readBody(request, signUpRequest);
  refuseUntil(await countSignUp(visitorAddress(request)));
  const account = await createAccount(details);
  if (!account) throw new ApiError("email_taken");
  return answerWithSession(request, account, 201);
});
