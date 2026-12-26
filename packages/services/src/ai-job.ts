import type { WithId } from "mongodb";
import type { JobRecord } from "@explanimo/shared/database";
import { failJob, reportEvery, reportJob } from "@explanimo/shared/storyboards";
import { IdeaProblem } from "./ideas.ts";

type Tools = {
  say: (text: string) => void;
  /** Throws when the job has ended, so that nobody waits for the answer any more. */
  beforeRequest: () => Promise<void>;
};

/** Runs a job that asks the AI, and saves why it failed if it does. It never throws. */
export async function runAiJob(name: string, job: WithId<JobRecord>, work: (tools: Tools) => Promise<void>) {
  const say = (text: string) => console.warn(`${name}: ${text}`);
  // The computer may have slept in the middle of this job, and another one may be running by now.
  const beforeRequest = async () => {
    if (!(await reportJob(job._id))) throw new Error("This job has already ended, so no more requests are sent");
  };
  const alive = setInterval(() => void reportJob(job._id).catch(() => {}), reportEvery);
  try {
    await work({ say, beforeRequest });
  } catch (error) {
    const known = error instanceof IdeaProblem ? error : undefined;
    const cause = known?.cause ?? error;
    say(cause instanceof Error ? `${cause.name}: ${cause.message}` : "unknown error");
    const saved = known ? { code: known.code, ...(known.resetsAt && { resetsAt: known.resetsAt }) } : { code: "internal" as const };
    await failJob(job._id, saved).catch(() => say("the failure could not be saved"));
  } finally {
    clearInterval(alive);
  }
}
