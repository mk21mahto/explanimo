import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Account } from "@explanimo/shared/account-rules";
import { toAccount } from "@explanimo/shared/accounts";
import { accountForToken } from "@explanimo/shared/sessions";
import { sessionCookie } from "./session-cookie";

/** The signed-in account's own record, looked up once for each page view. It never leaves the server. */
export const accountRecord = cache(async () => accountForToken((await cookies()).get(sessionCookie)?.value));

/** The signed-in account as the browser may see it. */
export async function currentAccount() {
  const record = await accountRecord();
  return record && toAccount(record);
}

/** Every private page calls this first. Without a good session it opens the sign-in page instead. */
export async function requireAccount(): Promise<Account> {
  const account = await currentAccount();
  if (account) return account;
  const path = (await headers()).get("x-explanimo-path") ?? "/";
  redirect(`/login?next=${encodeURIComponent(path)}`);
}
