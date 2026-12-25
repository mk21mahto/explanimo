// Switches one account off or on: npm run account -- disable someone@example.com
import { setDisabled } from "../packages/shared/src/accounts.ts";
import { closeDatabase } from "../packages/shared/src/database.ts";

const [action, email] = process.argv.slice(2);
if ((action !== "disable" && action !== "enable") || !email) {
  console.error("Use: npm run account -- disable <email>, or: npm run account -- enable <email>");
  process.exit(1);
}
const count = await setDisabled(email, action === "disable");
console.log(count === 0 ? "No account has this email." : action === "disable" ? "Switched off, and signed out everywhere." : "Switched on.");
await closeDatabase();
if (count === 0) process.exitCode = 1;
