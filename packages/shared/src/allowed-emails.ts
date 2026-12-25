import { emailAddress } from "./account-rules.ts";
import { database } from "./database.ts";

/**
 * The emails that may create an account. The list is only for sign-up:
 * an account that exists is closed with setDisabled, not by taking its email off the list.
 */
export async function isAllowed(email: string) {
  const { allowedEmails } = await database();
  return Boolean(await allowedEmails.findOne({ _id: emailAddress.parse(email) }));
}

export async function allowEmail(email: string) {
  const { allowedEmails } = await database();
  await allowedEmails.updateOne({ _id: emailAddress.parse(email) }, { $setOnInsert: { addedAt: new Date() } }, { upsert: true });
}

/** Says whether the email was on the list, and whether an account with it stays open. */
export async function removeEmail(email: string) {
  const { accounts, allowedEmails } = await database();
  const _id = emailAddress.parse(email);
  const { deletedCount } = await allowedEmails.deleteOne({ _id });
  return { removed: deletedCount === 1, hasAccount: Boolean(await accounts.findOne({ email: _id })) };
}

export async function listEmails() {
  const { accounts, allowedEmails } = await database();
  const [allowed, people] = await Promise.all([
    allowedEmails.find().toArray(),
    accounts.find({}, { projection: { email: 1, disabledAt: 1 } }).toArray(),
  ]);
  const states = new Map(allowed.map(({ _id }) => [_id, "may sign up"]));
  for (const { email, disabledAt } of people) states.set(email, disabledAt ? "account, switched off" : "account");
  return [...states].sort(([a], [b]) => a.localeCompare(b));
}
