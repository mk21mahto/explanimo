import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Account } from "@explanimo/shared/account-rules";
import { toAccount } from "@explanimo/shared/accounts";
import { accountForToken } from "@explanimo/shared/sessions";
import { samplesAreOpen, sessionCookie } from "./session-cookie";

const sampleAccount: Account = {
  id: "sample", email: "you@example.com", name: "Sample", timeZone: "UTC",
  defaults: { voice: "af_heart", targetSeconds: 60 }, pronunciations: [], lastSignInAt: new Date(0).toISOString(),
};

/** The signed-in account, looked up once for each page view. */
export const currentAccount = cache(async () => {
  const record = await accountForToken((await cookies()).get(sessionCookie)?.value);
  return record && toAccount(record);
});

/** Every private page calls this first. Without a good session it opens the sign-in page instead. */
export async function requireAccount(): Promise<Account> {
  if (samplesAreOpen()) return sampleAccount;
  const account = await currentAccount();
  if (account) return account;
  const path = (await headers()).get("x-explanimo-path") ?? "/";
  redirect(`/login?next=${encodeURIComponent(path)}`);
}
