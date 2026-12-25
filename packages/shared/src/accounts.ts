import { MongoServerError, type ObjectId, type WithId } from "mongodb";
import type { Account, AccountChange, SignUpRequest } from "./account-rules.ts";
import { database, type AccountRecord } from "./database.ts";
import { checkPassword, hashPassword } from "./passwords.ts";
import { forgetTries } from "./sign-in-tries.ts";

/** The list is read each time, so removing an email blocks that person at their next request. */
export function isAllowed(email: string, list = process.env.ALLOWED_EMAILS ?? "") {
  return list.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean).includes(email.trim().toLowerCase());
}

export function mayUse(account: Pick<AccountRecord, "email" | "disabledAt">) {
  return !account.disabledAt && isAllowed(account.email);
}

/** Creates an account. The caller first checks that the email is allowed. An email that is taken gives `undefined`. */
export async function createAccount({ name, email, password, timeZone = "UTC" }: SignUpRequest) {
  const { accounts } = await database();
  if (await accounts.findOne({ email })) return undefined;
  const now = new Date();
  const account: AccountRecord = {
    email,
    passwordHash: await hashPassword(password),
    name,
    timeZone,
    defaults: { voice: "af_heart", targetSeconds: 60 },
    pronunciations: [],
    lastSignInAt: now,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const { insertedId } = await accounts.insertOne(account);
    return { ...account, _id: insertedId };
  } catch (error) {
    // The unique index decides when two sign-ups arrive at once.
    if (error instanceof MongoServerError && error.code === 11000) return undefined;
    throw error;
  }
}

/** The account, if the password is right. An unknown email takes just as long, so timing gives nothing away. */
export async function accountForPassword(email: string, password: string) {
  const { accounts } = await database();
  const account = await accounts.findOne({ email });
  const right = await checkPassword(password, account?.passwordHash);
  return right ? account ?? undefined : undefined;
}

export async function recordSignIn(id: ObjectId) {
  const { accounts } = await database();
  await accounts.updateOne({ _id: id }, { $set: { lastSignInAt: new Date() } });
}

/** Replaces a forgotten password, ends every session and forgets the wrong guesses. */
export async function resetPassword(email: string, password: string) {
  const { accounts, sessions } = await database();
  const account = await accounts.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: { passwordHash: await hashPassword(password), updatedAt: new Date() } },
  );
  if (!account) return false;
  await sessions.deleteMany({ accountId: account._id });
  await forgetTries(account.email);
  return true;
}

export async function changeAccount(id: ObjectId, change: AccountChange) {
  const { accounts } = await database();
  const { defaults = {}, ...rest } = change;
  const set = Object.fromEntries(
    [...Object.entries(rest), ...Object.entries(defaults).map(([key, value]) => [`defaults.${key}`, value] as const)]
      .filter(([, value]) => value !== undefined),
  );
  return accounts.findOneAndUpdate({ _id: id }, { $set: { ...set, updatedAt: new Date() } }, { returnDocument: "after" });
}

/** Switches an account off or on. Switching off also ends all its sessions. */
export async function setDisabled(email: string, disabled: boolean) {
  const { accounts, sessions } = await database();
  const now = new Date();
  const account = await accounts.findOneAndUpdate({ email: email.trim().toLowerCase() }, disabled
    ? { $set: { disabledAt: now, updatedAt: now } }
    : { $unset: { disabledAt: "" }, $set: { updatedAt: now } });
  if (account && disabled) await sessions.deleteMany({ accountId: account._id });
  return Boolean(account);
}

export function toAccount(record: WithId<AccountRecord>): Account {
  const { _id, email, name, timeZone, defaults, pronunciations, lastSignInAt } = record;
  return { id: _id.toHexString(), email, name, timeZone, defaults, pronunciations, lastSignInAt: lastSignInAt.toISOString() };
}
