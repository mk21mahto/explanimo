import type { ObjectId, WithId } from "mongodb";
import { isTimeZone, type Account, type AccountChange } from "./account-rules.ts";
import { database, type AccountRecord } from "./database.ts";

export type Person = { googleId: string; email: string; name: string };

/** The list is read each time, so removing an email blocks that person at their next request. */
export function isAllowed(email: string, list = process.env.ALLOWED_EMAILS ?? "") {
  return list.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean).includes(email.trim().toLowerCase());
}

export function mayUse(account: Pick<AccountRecord, "email" | "disabledAt">) {
  return !account.disabledAt && isAllowed(account.email);
}

/**
 * Finds the person's account, or creates it the first time.
 * Someone who may not come in gets `undefined`, and nothing about them is saved.
 */
export async function accountForSignIn(person: Person, timeZone = "UTC") {
  const email = person.email.trim().toLowerCase();
  if (!isAllowed(email)) return undefined;
  const { accounts } = await database();
  const { googleId } = person;
  if (await accounts.findOne({ googleId, disabledAt: { $exists: true } })) return undefined;

  const now = new Date();
  // The unique index on googleId makes sure that two sign-ins at once create one account.
  const account = await accounts.findOneAndUpdate(
    { googleId },
    {
      $set: { email, name: person.name, lastSignInAt: now, updatedAt: now },
      $setOnInsert: {
        timeZone: isTimeZone(timeZone) ? timeZone : "UTC",
        defaults: { voice: "af_heart", targetSeconds: 60 },
        pronunciations: [],
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  return account ?? undefined;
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

/** Switches every account with this email off or on. Switching off also ends all its sessions. */
export async function setDisabled(email: string, disabled: boolean) {
  const { accounts, sessions } = await database();
  const found = await accounts.find({ email: email.trim().toLowerCase() }).toArray();
  const ids = found.map(({ _id }) => _id);
  const now = new Date();
  await accounts.updateMany({ _id: { $in: ids } }, disabled
    ? { $set: { disabledAt: now, updatedAt: now } }
    : { $unset: { disabledAt: "" }, $set: { updatedAt: now } });
  if (disabled) await sessions.deleteMany({ accountId: { $in: ids } });
  return ids.length;
}

export function toAccount(record: WithId<AccountRecord>): Account {
  const { _id, email, name, timeZone, defaults, pronunciations, lastSignInAt } = record;
  return { id: _id.toHexString(), email, name, timeZone, defaults, pronunciations, lastSignInAt: lastSignInAt.toISOString() };
}
