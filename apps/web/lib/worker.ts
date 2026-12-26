import "server-only";
import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import path from "node:path";
import { dataFolder } from "@explanimo/shared/files";

/**
 * Starts the program that makes the video of one job. It runs on its own, so it goes on when the app is stopped.
 * Another way to run jobs, such as Trigger.dev, only has to replace this function.
 */
export function startWorker(jobId: string) {
  const root = path.join(/* turbopackIgnore: true */ process.cwd(), "../..");
  mkdirSync(/* turbopackIgnore: true */ dataFolder(), { recursive: true });
  const log = openSync(/* turbopackIgnore: true */ path.join(dataFolder(), "worker.log"), "a");
  // Options for the app's own Node.js, such as a debugger, would disturb the worker.
  const { NODE_OPTIONS: _, ...env } = process.env;
  try {
    const child = spawn(process.execPath, [path.join(root, "apps/worker/src/main.ts"), jobId], {
      cwd: root, detached: true, stdio: ["ignore", log, log], env: { ...env, EXPLANIMO_DATA: dataFolder() } as unknown as NodeJS.ProcessEnv,
    });
    // A worker that cannot start leaves a quiet job behind, which counts as failed after 2 minutes.
    child.on("error", (error) => console.error(`The worker did not start: ${error.message}`));
    child.unref();
  } finally {
    closeSync(log);
  }
}
