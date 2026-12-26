import { failJob, finishStoryboard, reportEvery, reportJob, type startStoryboard } from "@explanimo/shared/storyboards";
import { toContent } from "@explanimo/shared/version-rules";
import { geminiProblem, IdeaProblem } from "./ideas.ts";
import { writeStoryboard } from "./write-storyboard.ts";

/**
 * Writes the storyboard of one video and saves it, or saves why that failed. It never throws.
 * It runs inside the app for now. It needs nothing from the app, so the worker can take it over in the video step.
 */
export async function runStoryboardJob(options: {
  job: Parameters<typeof finishStoryboard>[0];
  video: Parameters<typeof startStoryboard>[0];
  apiKey: string;
  write?: typeof writeStoryboard;
}) {
  const { job, video, apiKey, write = writeStoryboard } = options;
  const say = (text: string) => console.warn(`Storyboard: ${text}`);
  // The computer may have slept in the middle of this job, and another one may be running by now.
  const beforeRequest = async () => {
    if (!(await reportJob(job._id))) throw new Error("This job has already ended, so no more requests are sent");
  };
  const alive = setInterval(() => void reportJob(job._id).catch(() => {}), reportEvery);
  try {
    const storyboard = await write({ apiKey, idea: video.idea, targetSeconds: video.targetSeconds, beforeRequest, log: say }).catch((error: unknown) => {
      throw geminiProblem(error);
    });
    const content = toContent(storyboard);
    if (!content.scenes.length) throw geminiProblem(new Error("The storyboard has no scenes"));
    await finishStoryboard(job, content);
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
