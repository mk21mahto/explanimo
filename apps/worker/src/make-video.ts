import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { ObjectId } from "mongodb";
import { voiceTiming } from "@explanimo/motion/timing";
import { database, type JobRecord } from "@explanimo/shared/database";
import { saveFile } from "@explanimo/shared/files";
import { failJob, reportJob } from "@explanimo/shared/storyboards";
import { maxSeconds } from "@explanimo/shared/version-rules";
import { finishVideo, saveProgress, takeSlot } from "@explanimo/shared/video-jobs";
import { BadVideo, checkVideo, makeVideoFile } from "./render.ts";
import { speakScenes, VoiceMissing } from "./voice.ts";

class TooLong extends Error {
  override name = "TooLong";
}
/** The person cancelled, or the job was quiet for too long because the computer slept. */
class Ended extends Error {
  override name = "Ended";
}

const defaultTools = { speakScenes, makeVideoFile, checkVideo };

/**
 * Makes the video of one job and saves it, or saves why that failed. It never throws.
 * It only needs the number of the job, so another machine could run it too.
 */
export async function runVideoJob(id: ObjectId, tools = defaultTools, every = 3000) {
  const say = (text: string) => console.log(`${new Date().toISOString()} ${id.toHexString()}: ${text}`);
  const stop = new AbortController();
  const { signal } = stop;
  // Says that the job is alive, and finds out when somebody cancelled it.
  const alive = setInterval(() => {
    reportJob(id).then((active) => active || stop.abort(new Ended("This job has ended")), () => {});
  }, every);
  let temporary: string | undefined;
  try {
    for (let turn = await takeSlot(id); turn !== "taken"; turn = await takeSlot(id)) {
      if (turn === "ended") throw new Ended("This job has ended");
      await wait(every, undefined, { signal });
    }
    temporary = await mkdtemp(path.join(tmpdir(), "explanimo-"));
    await work(id, temporary, signal, tools, say);
    say("done");
  } catch (error) {
    // Whatever broke after the job had ended is not a failure of the video.
    if (signal.aborted || error instanceof Ended) return say("stopped, because the job had ended");
    say(error instanceof Error ? `${error.name}: ${error.message}` : "unknown error");
    const code = error instanceof VoiceMissing ? "voice_missing" : error instanceof TooLong ? "too_long" : "internal";
    await failJob(id, { code }).catch(() => say("the failure could not be saved"));
  } finally {
    clearInterval(alive);
    if (temporary) await rm(temporary, { recursive: true, force: true }).catch(() => {});
  }
}

async function work(id: ObjectId, temporary: string, signal: AbortSignal, tools: typeof defaultTools, say: (text: string) => void) {
  const { jobs, versions } = await database();
  const job = await jobs.findOne({ _id: id });
  const version = job?.versionId && (await versions.findOne({ _id: job.versionId }));
  if (!job || !version) throw new Error("The storyboard of this job is gone");
  const { scenes, number, voice } = version;
  const storyboard = { title: scenes[0]!.heading, scenes };
  const folder = `videos/${version.videoId.toHexString()}`;

  // Voice.
  const sceneProgress: NonNullable<JobRecord["sceneProgress"]> = scenes.map((scene) => ({ sceneId: scene.id, voice: "waiting" }));
  const showVoices = () => {
    const next = sceneProgress.find((scene) => scene.voice === "waiting");
    if (next && !sceneProgress.some((scene) => scene.voice === "working")) next.voice = "working";
    return saveProgress(id, { currentStep: "voice", sceneProgress });
  };
  await showVoices();
  const voices = await tools.speakScenes({
    videoId: version.videoId.toHexString(), voice, narrations: scenes.map((scene) => scene.narration), temporary, signal,
    onScene: async (index) => {
      sceneProgress[index]!.voice = "done";
      await showVoices();
    },
  });
  signal.throwIfAborted();

  // Timing.
  await saveProgress(id, { currentStep: "timing" });
  const timing = voiceTiming(storyboard, voices);
  const seconds = timing.at(-1)!.end;
  if (seconds > maxSeconds) throw new TooLong(`The video would take ${seconds} seconds`);
  say(`${scenes.length} scenes, ${seconds.toFixed(1)} seconds`);

  // Render and verify. A bad file is made once more before the job gives up.
  for (let round = 1; ; round++) {
    await saveProgress(id, { currentStep: "render", rendered: 0 });
    let shown = 0;
    const made = await tools.makeVideoFile({
      storyboard, timing, voices, temporary, signal,
      onRendered: (part) => {
        if (part < shown + 0.02) return;
        shown = part;
        void saveProgress(id, { rendered: Math.round(part * 100) / 100 }).catch(() => {});
      },
    });
    signal.throwIfAborted();
    await saveProgress(id, { currentStep: "verify", rendered: 1 });
    try {
      const { thumbnail, bytes } = await tools.checkVideo({ ...made, timing, temporary });
      signal.throwIfAborted();
      const [videoFile, thumbnailFile] = await Promise.all([
        saveFile(made.video, `${folder}/versions/${number}/video.mp4`),
        saveFile(thumbnail, `${folder}/versions/${number}/thumbnail.jpg`),
      ]);
      const sceneTimes = timing.map(({ start, end }, i) => ({ sceneId: scenes[i]!.id, start, end }));
      return await finishVideo(job, { videoFile, thumbnailFile, bytes, seconds, sceneTimes, renderedAt: new Date() });
    } catch (error) {
      if (!(error instanceof BadVideo) || round === 2) throw error;
      say(`${error.message}. Trying once more`);
    }
  }
}
