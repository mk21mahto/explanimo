import { NextResponse } from "next/server";
import { accountChange } from "@explanimo/shared/account-rules";
import { changeAccount, toAccount } from "@explanimo/shared/accounts";
import { ApiError, readBody, signedIn } from "@/lib/api";

export const GET = signedIn(async (_request, account) => NextResponse.json({ account: toAccount(account) }));

export const PATCH = signedIn(async (request, account) => {
  const changed = await changeAccount(account._id, await readBody(request, accountChange));
  if (!changed) throw new ApiError("signed_out");
  return NextResponse.json({ account: toAccount(changed) });
});
