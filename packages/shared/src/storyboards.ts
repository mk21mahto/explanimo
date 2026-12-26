import { isDeepStrictEqual } from "node:util";
import { MongoServerError, ObjectId, type ClientSession, type Filter, type WithId } from "mongodb";
import { database, type JobRecord, type VersionRecord, type VideoRecord } from "./database.ts";
import { estimatedSeconds, type Version, type VersionChange, type VersionContent } from "./version-rules.ts";
import { findVideo } from "./videos.ts";

/** A running job reports often. One that has been quiet for this long died with its server. */
const quietFor = 2 * 60_000;
export const reportEvery = 30_000;

/** Ends the jobs of one video that died, or of all videos. */
export async function endQuietJobs(videoId?: ObjectId) {
  const { jobs } = await database();
  const quiet = { ...(videoId && { videoId }), active: true, lastProgressAt: { $lt: new Date(Date.now() - quietFor) } };
  for (const { _id } of await jobs.find(quiet, { projection: { _id: 1 } }).toArray()) await failJob(_id, { code: "internal" }, quiet);
}

/** Starts the job that writes a storyboard. The database allows only one active job for each video. */
export async function startStoryboard(video: WithId<VideoRecord>) {
  const { jobs, videos } = await database();
  await endQuietJobs(video._id);
  const now = new Date();
  const job: JobRecord = { videoId: video._id, kind: "write_storyboard", state: "running", active: true, lastProgressAt: now, createdAt: now };
  let _id: ObjectId;
  try {
    ({ insertedId: _id } = await jobs.insertOne(job));
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return { problem: "job_running" as const };
    throw error;
  }
  // Another job may have finished just before this one was added.
  const fresh = await videos.findOne({ _id: video._id, status: "idea", deletedAt: { $exists: false } });
  if (fresh) return { job: { ...job, _id }, video: fresh };
  await jobs.deleteOne({ _id });
  return { problem: "wrong_status" as const };
}

/** Says that a job is still being worked on. The answer is false when it has already ended, for example because it was quiet for too long. */
export async function reportJob(_id: ObjectId) {
  const { jobs } = await database();
  const { matchedCount } = await jobs.updateOne({ _id, active: true }, { $set: { lastProgressAt: new Date() } });
  return matchedCount > 0;
}

/**
 * After a change by chat was cancelled or failed, the finished video from before is shown again, and the suggestion is open again.
 * The answer is false when this job was not about such a change.
 */
export async function backToFinished({ videoId, versionId, messageId }: JobRecord, session: ClientSession) {
  const { messages, versions, videos } = await database();
  const version = messageId && (await versions.findOne({ _id: versionId }, { session }));
  if (!version?.basedOn) return false;
  await videos.updateOne({ _id: videoId, status: "creating", currentVersionId: versionId }, { $set: { status: "ready", currentVersionId: version.basedOn, updatedAt: new Date() } }, { session });
  await messages.updateOne({ _id: messageId, "change.resultVersionId": versionId }, { $set: { "change.state": "proposed" }, $unset: { "change.resultVersionId": "" } }, { session });
  return true;
}

/** Ends a job with the reason. A video that could not be made then needs attention, unless an earlier one can be shown. `only` adds a condition that must still be true. */
export async function failJob(_id: ObjectId, error: JobRecord["error"], only: Filter<JobRecord> = {}) {
  const { client, jobs, videos } = await database();
  await client.withSession((session) => session.withTransaction(async () => {
    const now = new Date();
    const job = await jobs.findOneAndUpdate(
      { ...only, _id, active: true }, { $set: { state: "failed", active: false, error, finishedAt: now }, $unset: { slot: "" } }, { session });
    if (job?.kind !== "make_video" || (await backToFinished(job, session))) return;
    await videos.updateOne({ _id: job.videoId, status: "creating" }, { $set: { status: "needs_attention", updatedAt: now } }, { session });
  }));
}

/** Saves the first draft, ends the job and moves the video on. Either all three happen or none do. */
export async function finishStoryboard(job: WithId<JobRecord>, content: VersionContent) {
  const { client, jobs, versions, videos } = await database();
  await client.withSession((session) => session.withTransaction(async () => {
    const now = new Date(), _id = new ObjectId();
    const ended = await jobs.updateOne(
      { _id: job._id, active: true },
      { $set: { state: "done", active: false, versionId: _id, finishedAt: now } }, { session });
    if (!ended.matchedCount) throw new Error("This job had already ended");
    const video = await videos.findOneAndUpdate(
      { _id: job.videoId, status: "idea" },
      { $set: { status: "storyboard", currentVersionId: _id, updatedAt: now }, $inc: { lastVersionNumber: 1 } },
      { session, returnDocument: "after" });
    if (!video) throw new Error("This video is no longer an idea");
    await versions.insertOne({
      _id, videoId: video._id, number: video.lastVersionNumber, source: "storyboard", state: "draft", saveNumber: 0,
      targetSeconds: video.targetSeconds, voice: video.voice, ...content, estimatedSeconds: estimatedSeconds(content.scenes),
      createdAt: now, updatedAt: now,
    }, { session });
  }));
}

/** The newest job of a video. */
export async function latestJob(videoId: ObjectId) {
  await endQuietJobs(videoId);
  const { jobs } = await database();
  return (await jobs.find({ videoId }).sort({ _id: -1 }).limit(1).next()) ?? undefined;
}

/** One record that belongs to a video of this account. */
export async function owned<T extends { videoId: ObjectId }>(accountId: ObjectId, id: string, find: (_id: ObjectId) => Promise<WithId<T> | null>) {
  if (!/^[0-9a-f]{24}$/.test(id)) return undefined;
  const record = await find(new ObjectId(id));
  const video = record && (await findVideo(accountId, record.videoId.toHexString()));
  return video ? { record, video } : undefined;
}

export async function findJob(accountId: ObjectId, id: string) {
  const { jobs } = await database();
  const found = await owned<JobRecord>(accountId, id, (_id) => jobs.findOne({ _id }));
  if (!found?.record.active) return found?.record;
  await endQuietJobs(found.record.videoId);
  return (await jobs.findOne({ _id: found.record._id })) ?? undefined;
}

export async function findVersion(accountId: ObjectId, id: string) {
  const { versions } = await database();
  const found = await owned<VersionRecord>(accountId, id, (_id) => versions.findOne({ _id }));
  return found && { version: found.record, video: found.video };
}

/** The version that the screens show. */
export async function currentVersion({ currentVersionId }: VideoRecord) {
  const { versions } = await database();
  return (currentVersionId && (await versions.findOne({ _id: currentVersionId }))) || undefined;
}

/** Autosave. It gives `undefined` if somebody else saved in between, and then nothing is overwritten. */
export async function saveVersion(version: WithId<VersionRecord>, { saveNumber, set }: VersionChange) {
  const { versions, videos } = await database();
  const now = new Date();
  const saved = await versions.findOneAndUpdate(
    { _id: version._id, state: "draft", saveNumber },
    { $set: { ...set, ...(set.scenes && { estimatedSeconds: estimatedSeconds(set.scenes) }), updatedAt: now }, $inc: { saveNumber: 1 } },
    { returnDocument: "after" },
  );
  if (saved) {
    await videos.updateOne({ _id: version.videoId }, { $set: { updatedAt: now } });
    return saved;
  }
  // The answer to the last save may have been lost on its way. The same save sent again is no conflict.
  const newest = await versions.findOne({ _id: version._id });
  const same = newest?.saveNumber === saveNumber + 1 && Object.entries(set).every(([name, value]) => isDeepStrictEqual(newest[name as keyof typeof set], value));
  return same ? newest : undefined;
}

/** The finished version that a storyboard was made from, also when other unfinished ones lie in between. */
export async function finishedBefore({ videoId, basedOn }: Pick<VersionRecord, "videoId" | "basedOn">, session?: ClientSession) {
  const { versions } = await database();
  let before = basedOn && (await versions.findOne({ _id: basedOn, videoId }, { session }));
  while (before && !before.result) before = before.basedOn && (await versions.findOne({ _id: before.basedOn, videoId }, { session }));
  return before ?? undefined;
}

/** The newest edited storyboard of this finished version that has no video yet. The person left it to go back to the video. */
async function leftStoryboard({ videoId, _id }: WithId<VersionRecord>, session: ClientSession) {
  const { versions } = await database();
  for (const edited of await versions.find({ videoId, source: "edit", result: { $exists: false } }, { session }).sort({ number: -1 }).toArray())
    if ((await finishedBefore(edited, session))?._id.equals(_id)) return edited;
}

/**
 * Makes an editable copy of an approved storyboard. Pressed twice, it gives the first copy again. A change that is being worked out is given up.
 * For a finished video, a storyboard that was edited before and left comes back instead, so that no edits are lost.
 */
export async function copyVersion(old: WithId<VersionRecord>) {
  const { _id: basedOn, ...version } = old;
  const { client, jobs, versions, videos } = await database();
  await client.withSession((session) => session.withTransaction(async () => {
    const left = old.result && (await leftStoryboard(old, session));
    const now = new Date(), _id = left?._id ?? new ObjectId();
    const video = await videos.findOneAndUpdate(
      { _id: version.videoId, status: { $in: ["storyboard", "ready", "needs_attention"] }, currentVersionId: basedOn },
      { $set: { status: "storyboard", currentVersionId: _id, updatedAt: now }, $inc: { lastVersionNumber: left ? 0 : 1 } },
      { session, returnDocument: "after" });
    if (!video) return;
    await jobs.updateOne({ videoId: video._id, kind: "apply_change", active: true }, { $set: { state: "cancelled", active: false, finishedAt: now } }, { session });
    if (left) return;
    const { lockedAt: _, result: __, summary: ___, ...content } = version;
    await versions.insertOne(
      { ...content, _id, basedOn, number: video.lastVersionNumber, source: "edit", state: "draft", saveNumber: 0, createdAt: now, updatedAt: now },
      { session });
  }));
  const video = await videos.findOne({ _id: version.videoId });
  return video ? currentVersion(video) : undefined;
}

/** Which of these videos have an approved storyboard, for example after making the video was cancelled. */
export async function approvedVideos(list: WithId<VideoRecord>[]) {
  const ids = list.flatMap(({ currentVersionId }) => currentVersionId ?? []);
  if (!ids.length) return [];
  const { versions } = await database();
  const locked = await versions.find({ _id: { $in: ids }, state: "locked" }, { projection: { videoId: 1 } }).toArray();
  return locked.map(({ videoId }) => videoId.toHexString());
}

export function toVersion({ _id, number, state, saveNumber, targetSeconds, scenes, claims }: WithId<VersionRecord>): Version {
  return { id: _id.toHexString(), number, state, saveNumber, targetSeconds, scenes, claims };
}
