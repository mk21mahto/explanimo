// Looks after the accounts from this computer. Without an action it prints the list of actions.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { emailAddress, newPassword, passwordLength } from "../packages/shared/src/account-rules.ts";
import { resetPassword, setDisabled } from "../packages/shared/src/accounts.ts";
import { allowEmail, listEmails, removeEmail } from "../packages/shared/src/allowed-emails.ts";
import { closeDatabase } from "../packages/shared/src/database.ts";

/** A problem to explain to the person at the keyboard. */
const stop = (message: string): never => { throw new Error(message); };

/** Asks for the new password twice, without showing it. */
async function askPassword() {
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const lines = createInterface({ input: process.stdin, output: hidden, terminal: true });
  const answers: string[] = [];
  process.stdout.write("New password (it stays hidden): ");
  for await (const line of lines) {
    process.stdout.write("\n");
    answers.push(line);
    if (answers.length === 2) break;
    process.stdout.write("The same password again: ");
  }
  lines.close();
  if (answers.length < 2 || answers[0] !== answers[1]) stop("The two passwords are not the same. Nothing was changed.");
  if (!newPassword.safeParse(answers[0]).success) stop(`Use ${passwordLength.min} to ${passwordLength.max} characters. Nothing was changed.`);
  return answers[0]!;
}

const noAccount = "No account has this email.";
const actions: Record<string, (email: string) => Promise<string>> = {
  async allow(email) {
    await allowEmail(email);
    return "This email may now create an account.";
  },
  async remove(email) {
    const { removed, hasAccount } = await removeEmail(email);
    const result = removed ? "This email is off the list." : "This email was not on the list.";
    return hasAccount ? `${result} Its account still works. Use "disable" to close it.` : result;
  },
  disable: async (email) => (await setDisabled(email, true)) ? "Switched off, and signed out everywhere." : stop(noAccount),
  enable: async (email) => (await setDisabled(email, false)) ? "Switched on." : stop(noAccount),
  "reset-password": async (email) =>
    (await resetPassword(email, await askPassword())) ? "The password is changed, and every device is signed out." : stop(noAccount),
};

const [name = "", email = ""] = process.argv.slice(2);
try {
  if (name === "list") {
    const emails = await listEmails();
    console.log(emails.map(([address, state]) => `${address}  (${state})`).join("\n") || "The list is empty.");
  } else {
    const action = actions[name] ?? stop(`Use: npm run account -- list\n     npm run account -- <${Object.keys(actions).join(" | ")}> <email>`);
    const checked = emailAddress.safeParse(email);
    console.log(await action(checked.success ? checked.data : stop("Type a full email address after the action.")));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "That did not work.");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
