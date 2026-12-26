import { MongoServerError, ObjectId, type WithId } from "mongodb";
import { database, type JobRecord, type MessageRecord, type VersionRecord, type VideoRecord } from "./database.ts";
import { endQuietJobs, owned } from "./storyboards.ts";
import { estimatedSeconds } from "./version-rules.ts";

const isDouble = (error: unknown) => error instanceof MongoServerError && error.code === 11000;
/** The video is finished and still shows this version. */
const showing = (videoId: ObjectId, versionId: ObjectId) => ({ _id: videoId, currentVersionId: versionId, status: "ready" as const, deletedAt: { $exists: false } });

/** Saves what the person wants to change and starts the job that works it out. Either both happen or none does. */
export async function startChange({ _id: versionId, videoId }: WithId<VersionRecord>, text: string) {
  const { client, jobs, messages, videos } = await database();
  await endQuietJobs(videoId);
  const now = new Date(), messageId = new ObjectId();
  const job: WithId<JobRecord> = {
    _id: new ObjectId(), videoId, versionId, messageId, kind: "apply_change", state: "running", active: true, lastProgressAt: now, createdAt: now,
  };
  try {
    return await client.withSession((session) => session.withTransaction(async () => {
      const { matchedCount } = await videos.updateOne(showing(videoId, versionId), { $set: { updatedAt: now } }, { session });
      if (!matchedCount) return { problem: "wrong_status" as const };
      await jobs.insertOne(job, { session });
      await messages.insertOne({ _id: messageId, videoId, versionId, place: "review", role: "user", text, createdAt: now }, { session });
      return { job };
    }));
  } catch (error) {
    if (isDouble(error)) return { problem: "job_running" as const };
    throw error;
  }
}

/** Saves the answer and ends the job. An older suggestion that is still open is replaced by this one. */
export async function finishChange({ _id, videoId, versionId }: WithId<JobRecord>, answer: Pick<MessageRecord, "text" | "change">) {
  const { client, jobs, messages } = await database();
  await client.withSession((session) => session.withTransaction(async () => {
    const now = new Date();
    const ended = await jobs.updateOne({ _id, active: true }, { $set: { state: "done", active: false, finishedAt: now } }, { session });
    if (!ended.matchedCount) throw new Error("This job had already ended");
    await messages.updateMany({ videoId, versionId, "change.state": "proposed" }, { $set: { "change.state": "dismissed" } }, { session });
    await messages.insertOne({ videoId, versionId, place: "review", role: "assistant", ...answer, createdAt: now }, { session });
  }));
}

/** The latest messages about one version, oldest first. */
export async function changeMessages({ _id: versionId, videoId }: WithId<VersionRecord>, limit = 12) {
  const { messages } = await database();
  return (await messages.find({ videoId, versionId, place: "review" }).sort({ _id: -1 }).limit(limit).toArray()).reverse();
}

export async function findMessage(accountId: ObjectId, id: string) {
  const { messages } = await database();
  const found = await owned<MessageRecord>(accountId, id, (_id) => messages.findOne({ _id }));
  return found && { message: found.record, video: found.video };
}

/** The yes of the person: makes the new version and starts its video. Either everything happens or nothing does. */
export async function confirmChange({ _id: messageId, videoId, versionId: basedOn }: WithId<MessageRecord>) {
  const { client, jobs, messages, versions, videos } = await database();
  await endQuietJobs(videoId);
  try {
    return await client.withSession((session) => session.withTransaction(async () => {
      const now = new Date(), versionId = new ObjectId();
      const video = basedOn && (await videos.findOneAndUpdate(showing(videoId, basedOn),
        { $set: { status: "creating", currentVersionId: versionId, updatedAt: now }, $inc: { lastVersionNumber: 1 } }, { session, returnDocument: "after" }));
      const message = video && (await messages.findOneAndUpdate({ _id: messageId, "change.state": "proposed" },
        { $set: { "change.state": "applied", "change.resultVersionId": versionId } }, { session }));
      const old = message && (await versions.findOne({ _id: basedOn }, { session }));
      if (!old || !message.change) {
        await session.abortTransaction();
        return { problem: "wrong_status" as const };
      }
      const { content: { scenes, claims }, summary } = message.change;
      const version: WithId<VersionRecord> = {
        _id: versionId, videoId, number: video.lastVersionNumber, basedOn, source: "change", summary, state: "locked", saveNumber: 0,
        targetSeconds: old.targetSeconds, voice: old.voice, scenes, claims, estimatedSeconds: estimatedSeconds(scenes), lockedAt: now, createdAt: now, updatedAt: now,
      };
      await versions.insertOne(version, { session });
      const job: WithId<JobRecord> = {
        _id: new ObjectId(), videoId, versionId, messageId, kind: "make_video", state: "queued", active: true, lastProgressAt: now, createdAt: now,
        sceneProgress: scenes.map(({ id }) => ({ sceneId: id, voice: "waiting" })),
      };
      await jobs.insertOne(job, { session });
      return { job };
    }));
  } catch (error) {
    if (isDouble(error)) return { problem: "job_running" as const };
    throw error;
  }
}

/** The answer is false when the suggestion is not open any more. */
export async function dismissChange({ _id }: WithId<MessageRecord>) {
  const { messages } = await database();
  return (await messages.updateOne({ _id, "change.state": "proposed" }, { $set: { "change.state": "dismissed" } })).matchedCount > 0;
}

/** Every version of a video that has a finished file, newest first. */
export async function finishedVersions(videoId: ObjectId) {
  const { versions } = await database();
  return versions.find({ videoId, result: { $exists: true } }, { projection: { number: 1, summary: 1, result: 1 } }).sort({ number: -1 }).toArray();
}

/** Shows a finished version again, also from the storyboard. Nothing is made again, because its file still exists. An edited storyboard stays saved. */
export async function showVersion({ _id: videoId }: WithId<VideoRecord>, versionId: ObjectId) {
  const { client, jobs, versions, videos } = await database();
  await endQuietJobs(videoId);
  return client.withSession((session) => session.withTransaction(async () => {
    const version = await versions.findOne({ _id: versionId, videoId, result: { $exists: true } }, { session });
    if (!version) return { problem: "not_found" as const };
    const video = await videos.findOneAndUpdate({ _id: videoId, status: { $in: ["ready", "storyboard"] }, deletedAt: { $exists: false } },
      { $set: { status: "ready", currentVersionId: versionId, updatedAt: new Date() } }, { session, returnDocument: "after" });
    if (!video) return { problem: "wrong_status" as const };
    if (await jobs.findOne({ videoId, active: true }, { session })) {
      await session.abortTransaction();
      return { problem: "job_running" as const };
    }
    return { video, version };
  }));
}
