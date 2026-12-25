import { createHash } from "node:crypto";
import { database } from "./database.ts";

const minutes = 15;
/** Tries allowed in 15 minutes. The last one is high, so that a stranger cannot easily lock the owner out. */
const limits = { emailFromAddress: 5, address: 30, email: 100, signUpsFromAddress: 30 };

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

function counters(email: string, address: string) {
  return [
    { _id: hash(`both ${email} ${address}`), about: hash(email), limit: limits.emailFromAddress },
    { _id: hash(`address ${address}`), about: hash(address), limit: limits.address },
    { _id: hash(`email ${email}`), about: hash(email), limit: limits.email },
  ];
}

async function count(counters: { _id: string; about: string; limit: number }[]) {
  const { signInTries } = await database();
  const now = new Date();
  const running = { $gt: ["$expiresAt", now] };
  const results = await Promise.all(counters.map(async ({ _id, about, limit }) => {
    const record = await signInTries.findOneAndUpdate({ _id }, [{
      $set: {
        about,
        count: { $cond: [running, { $add: ["$count", 1] }, 1] },
        expiresAt: { $cond: [running, "$expiresAt", new Date(now.getTime() + minutes * 60_000)] },
      },
    }], { upsert: true, returnDocument: "after" });
    return record && record.count > limit ? record.expiresAt : undefined;
  }));
  return results.filter((date) => date !== undefined).sort((a, b) => b.getTime() - a.getTime())[0];
}

/**
 * Counts one try before the password is checked, so many guesses at once cannot slip through.
 * It returns the time to wait for, or `undefined` if this try may go on.
 */
export const countTry = (email: string, address: string) => count(counters(email, address));

/** Sign-ups have their own count, so they never use up the password tries. */
export const countSignUp = (address: string) =>
  count([{ _id: hash(`sign-up ${address}`), about: hash(address), limit: limits.signUpsFromAddress }]);

/** After a right password, that try no longer counts. */
export async function clearTry(email: string, address: string) {
  const { signInTries } = await database();
  const [both, ...others] = counters(email, address);
  await Promise.all([
    signInTries.deleteOne({ _id: both!._id }),
    signInTries.updateMany({ _id: { $in: others.map(({ _id }) => _id) } }, { $inc: { count: -1 } }),
  ]);
}

/** Forgets every try for this email, after a password reset. */
export async function forgetTries(email: string) {
  const { signInTries } = await database();
  await signInTries.deleteMany({ about: hash(email) });
}
