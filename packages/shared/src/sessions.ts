import { createHash, randomBytes } from "node:crypto";
import type { ObjectId } from "mongodb";
import { mayUse } from "./accounts.ts";
import { database } from "./database.ts";

export const sessionSeconds = 30 * 24 * 60 * 60;
const seenEvery = 60 * 60 * 1000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** Starts a session and returns the cookie value. Only its hash is saved. */
export async function startSession(accountId: ObjectId, device: string) {
  const { sessions } = await database();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await sessions.insertOne({
    accountId,
    tokenHash: hash(token),
    device,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + sessionSeconds * 1000),
  });
  return token;
}

/** The account behind a cookie, or `undefined` if the session or the account is no longer good. */
export async function accountForToken(token: string | undefined) {
  if (!token) return undefined;
  const { accounts, sessions } = await database();
  const now = new Date();
  // MongoDB removes expired sessions about once a minute, so the date is checked here too.
  const session = await sessions.findOne({ tokenHash: hash(token), expiresAt: { $gt: now } });
  if (!session) return undefined;

  const account = await accounts.findOne({ _id: session.accountId });
  if (!account || !mayUse(account)) {
    await sessions.deleteMany({ accountId: session.accountId });
    return undefined;
  }
  if (now.getTime() - session.lastSeenAt.getTime() > seenEvery) {
    await sessions.updateOne({ _id: session._id }, { $set: { lastSeenAt: now } });
  }
  return account;
}

export async function endSession(token: string | undefined) {
  if (!token) return;
  const { sessions } = await database();
  await sessions.deleteOne({ tokenHash: hash(token) });
}

/** A short name such as "Safari on iPhone", made from the browser's own description. */
export function deviceName(userAgent: string | null) {
  const text = userAgent ?? "";
  const pick = (choices: [RegExp, string][]) => choices.find(([pattern]) => pattern.test(text))?.[1];
  const browser = pick([[/Edg/, "Edge"], [/OPR\//, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Mac OS X/, "Mac"], [/Windows/, "Windows"], [/Linux|CrOS/, "Linux"]]);
  return `${browser ?? "Unknown browser"}${system ? ` on ${system}` : ""}`;
}
