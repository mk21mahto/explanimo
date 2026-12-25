// Looks after one account from this computer:
//   npm run account -- disable someone@example.com
//   npm run account -- enable someone@example.com
//   npm run account -- reset-password someone@example.com
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { newPassword, passwordLength } from "../packages/shared/src/account-rules.ts";
import { resetPassword, setDisabled } from "../packages/shared/src/accounts.ts";
import { closeDatabase } from "../packages/shared/src/database.ts";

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
  if (answers.length < 2 || answers[0] !== answers[1]) throw new Error("The two passwords are not the same. Nothing was changed.");
  if (!newPassword.safeParse(answers[0]).success) throw new Error(`Use ${passwordLength.min} to ${passwordLength.max} characters. Nothing was changed.`);
  return answers[0]!;
}

const actions: Record<string, (email: string) => Promise<[boolean, string]>> = {
  disable: async (email) => [await setDisabled(email, true), "Switched off, and signed out everywhere."],
  enable: async (email) => [await setDisabled(email, false), "Switched on."],
  "reset-password": async (email) => [await resetPassword(email, await askPassword()), "The password is changed, and every device is signed out."],
};

const [name = "", email] = process.argv.slice(2);
const action = actions[name];
if (!action || !email) {
  console.error(`Use: npm run account -- <${Object.keys(actions).join(" | ")}> <email>`);
  process.exit(1);
}
try {
  const [found, message] = await action(email);
  console.log(found ? message : "No account has this email.");
  if (!found) process.exitCode = 1;
} catch (error) {
  console.error(error instanceof Error ? error.message : "That did not work.");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
