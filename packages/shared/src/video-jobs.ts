import { MongoServerError, ObjectId, type WithId } from "mongodb";
import { database, type JobRecord, type VersionRecord } from "./database.ts";
import { backToFinished, endQuietJobs } from "./storyboards.ts";

/** Statuses in which a video can be made from the version on screen. */
const canStart = ["storyboard", "needs_attention"] as const;

/**
 * Locks the storyboard, adds the job and moves the video on. Either all three happen or none do.
 * Pressed twice, it gives the same job again, with `isNew` false. Without a job the storyboard was changed somewhere else.
 */
export async function startVideo({ _id: versionId, videoId, scenes }: WithId<VersionRecord>, saveNumber: number) {
  const { client, jobs, versions, videos } = await database();
  await endQuietJobs(videoId);
  const added = await client.withSession((session) => session.withTransaction(async () => {
    const now = new Date();
    const video = await videos.findOneAndUpdate(
      { _id: videoId, currentVersionId: versionId, status: { $in: [...canStart] }, deletedAt: { $exists: false } },
      { $set: { status: "creating", updatedAt: now } }, { session });
    if (!video) return undefined;
    const version = await versions.findOne({ _id: versionId, saveNumber }, { session });
    if (!version) {
      await session.abortTransaction();
      return undefined;
    }
    if (version.state === "draft") await versions.updateOne({ _id: versionId }, { $set: { state: "locked", lockedAt: now, updatedAt: now } }, { session });
    const job: WithId<JobRecord> = {
      _id: new ObjectId(), videoId, versionId, kind: "make_video", state: "queued", active: true, lastProgressAt: now, createdAt: now,
      sceneProgress: scenes.map(({ id }) => ({ sceneId: id, voice: "waiting" })),
    };
    await jobs.insertOne(job, { session });
    return job;
  }));
  if (added) return { job: added, isNew: true };
  // Another press was faster. An old tab never gets this far with a text that nobody approved.
  const job = await jobs.find({ versionId, kind: "make_video" }).sort({ _id: -1 }).limit(1).next();
  return job && job.state !== "failed" && job.state !== "cancelled" ? { job, isNew: false } : undefined;
}

/** Tries to become the one job that makes a video now. */
export async function takeSlot(_id: ObjectId): Promise<"taken" | "busy" | "ended"> {
  await endQuietJobs();
  const { jobs } = await database();
  const now = new Date();
  try {
    const { matchedCount } = await jobs.updateOne({ _id, state: "queued", active: true }, { $set: { state: "running", slot: "video", lastProgressAt: now } });
    return matchedCount ? "taken" : "ended";
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
    return (await jobs.updateOne({ _id, active: true }, { $set: { lastProgressAt: now } })).matchedCount ? "busy" : "ended";
  }
}

/** Saves how far the job is. */
export async function saveProgress(_id: ObjectId, set: Partial<Pick<JobRecord, "currentStep" | "sceneProgress" | "rendered">>) {
  const { jobs } = await database();
  await jobs.updateOne({ _id, active: true }, { $set: { ...set, lastProgressAt: new Date() } });
}

/** Saves the finished video, ends the job and marks the video as ready. */
export async function finishVideo({ _id, videoId, versionId }: WithId<JobRecord>, result: NonNullable<VersionRecord["result"]>) {
  const { client, jobs, versions, videos } = await database();
  await client.withSession((session) => session.withTransaction(async () => {
    const now = new Date();
    const ended = await jobs.updateOne({ _id, active: true }, { $set: { state: "done", active: false, finishedAt: now }, $unset: { slot: "" } }, { session });
    if (!ended.matchedCount) throw new Error("This job had already ended");
    await versions.updateOne({ _id: versionId }, { $set: { result } }, { session });
    await videos.updateOne({ _id: videoId, status: "creating" }, { $set: { status: "ready", updatedAt: now } }, { session });
  }));
}

/**
 * Stops making a video, or working out a change. The worker notices within a few seconds, and finished voices are kept.
 * The storyboard stays approved. After a change by chat, the finished video from before is shown again.
 */
export async function cancelJob({ _id, videoId }: WithId<JobRecord>) {
  const { client, jobs, videos } = await database();
  return client.withSession((session) => session.withTransaction(async () => {
    const now = new Date();
    const job = await jobs.findOneAndUpdate(
      { _id, kind: { $in: ["make_video", "apply_change"] }, active: true }, { $set: { state: "cancelled", active: false, finishedAt: now }, $unset: { slot: "" } },
      { session, returnDocument: "after" });
    if (job?.kind === "make_video" && !(await backToFinished(job, session))) await videos.updateOne({ _id: videoId, status: "creating" }, { $set: { status: "storyboard", updatedAt: now } }, { session });
    return job ?? undefined;
  }));
}
