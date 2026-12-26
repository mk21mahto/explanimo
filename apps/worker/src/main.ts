// Makes one video: node apps/worker/src/main.ts <job id>. The app starts it, see apps/web/lib/worker.ts.
import { spawn } from "node:child_process";
import { ObjectId } from "mongodb";
import { closeDatabase } from "@explanimo/shared/database";
import { runVideoJob } from "./make-video.ts";

const id = process.argv[2];
if (!id || !ObjectId.isValid(id)) {
  console.error("Use: node apps/worker/src/main.ts <job id>");
  process.exit(1);
}
// Keeps a Mac from falling asleep while nobody uses it. It ends together with this program. Closing the lid still stops the work.
if (process.platform === "darwin") spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore" }).on("error", () => {}).unref();
await runVideoJob(new ObjectId(id));
await closeDatabase().catch(() => {});
// The bundler sometimes leaves a helper running, which would keep this program open.
process.exit(0);
