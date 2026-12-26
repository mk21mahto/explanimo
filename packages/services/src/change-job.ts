import type { WithId } from "mongodb";
import { finishChange } from "@explanimo/shared/changes";
import type { JobRecord } from "@explanimo/shared/database";
import { runAiJob } from "./ai-job.ts";
import { geminiProblem } from "./ideas.ts";
import { writeChange, type FinishedVideo } from "./write-change.ts";

/** Works out one change and saves it as a suggestion, or saves why that failed. The finished video is not touched. It never throws. */
export const runChangeJob = ({ job, ...options }: { job: WithId<JobRecord>; video: FinishedVideo; request: string; apiKey: string; askAi?: Parameters<typeof writeChange>[0]["askAi"] }) =>
  runAiJob("Change", job, async ({ say, beforeRequest }) => {
    const result = await writeChange({ ...options, beforeRequest, log: say }).catch((error: unknown) => {
      throw geminiProblem(error);
    });
    if (result.kind === "answer") return finishChange(job, { text: result.text });
    const { summary, reply, content, seconds } = result;
    await finishChange(job, { text: reply || summary, change: { state: "proposed", summary, content, seconds } });
  });
