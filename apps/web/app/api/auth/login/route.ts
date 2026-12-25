import { loginRequest } from "@explanimo/shared/account-rules";
import { accountForPassword, recordSignIn } from "@explanimo/shared/accounts";
import { clearTry, countTry } from "@explanimo/shared/sign-in-tries";
import { ApiError, open, readBody } from "@/lib/api";
import { answerWithSession, refuseUntil, visitorAddress } from "@/lib/sign-in";

export const POST = open(async (request) => {
  const { email, password } = await readBody(request, loginRequest);
  const address = visitorAddress(request);
  refuseUntil(await countTry(email, address));
  const account = await accountForPassword(email, password);
  if (!account) throw new ApiError("wrong_password");
  // Only someone with the right password learns that the account is switched off.
  if (account.disabledAt) throw new ApiError("account_disabled");
  await Promise.all([recordSignIn(account._id), clearTry(email, address)]);
  return answerWithSession(request, account, 200);
});
