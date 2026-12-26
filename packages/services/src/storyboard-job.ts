import { finishStoryboard, type startStoryboard } from "@explanimo/shared/storyboards";
import { toContent } from "@explanimo/shared/version-rules";
import { runAiJob } from "./ai-job.ts";
import { geminiProblem } from "./ideas.ts";
import { writeStoryboard } from "./write-storyboard.ts";

/**
 * Writes the storyboard of one video and saves it, or saves why that failed. It never throws.
 * It runs inside the app for now. It needs nothing from the app, so the worker can take it over in the video step.
 */
export const runStoryboardJob = ({ job, video, apiKey, write = writeStoryboard }: {
  job: Parameters<typeof finishStoryboard>[0];
  video: Parameters<typeof startStoryboard>[0];
  apiKey: string;
  write?: typeof writeStoryboard;
}) =>
  runAiJob("Storyboard", job, async ({ say, beforeRequest }) => {
    const storyboard = await write({ apiKey, idea: video.idea, targetSeconds: video.targetSeconds, beforeRequest, log: say }).catch((error: unknown) => {
      throw geminiProblem(error);
    });
    const content = toContent(storyboard);
    if (!content.scenes.length) throw geminiProblem(new Error("The storyboard has no scenes"));
    await finishStoryboard(job, content);
  });
