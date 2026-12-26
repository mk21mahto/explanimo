import { MongoServerError, ObjectId, type WithId } from "mongodb";
import { database, type AccountRecord, type MessageRecord, type VideoRecord } from "./database.ts";
import { maxTitle, type Angle, type Message, type NewVideo, type Video, type VideoChange } from "./video-rules.ts";

/** The first line of what the person typed, until an idea gives a better title. */
export function titleFrom(topic: string) {
  const line = topic.trim().split(/\r?\n/)[0]!.trim();
  if (line.length <= maxTitle) return line;
  // Cutting by whole characters keeps an emoji from being split in two.
  let title = "";
  for (const letter of line) {
    if (title.length + letter.length > maxTitle - 1) break;
    title += letter;
  }
  return `${title.trimEnd()}…`;
}

/** Saves a new video. The same request sent twice gives the first video again. */
export async function createVideo(account: WithId<AccountRecord>, { requestId, topic, targetSeconds, voice }: NewVideo) {
  const { videos } = await database();
  const now = new Date();
  const video: VideoRecord = {
    accountId: account._id,
    requestId,
    title: titleFrom(topic),
    status: "idea",
    targetSeconds: targetSeconds ?? account.defaults.targetSeconds,
    lengthChosen: targetSeconds !== undefined,
    voice: voice ?? account.defaults.voice,
    idea: { topic },
    lastVersionNumber: 0,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const { insertedId } = await videos.insertOne(video);
    return { ...video, _id: insertedId };
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
    return (await videos.findOne({ accountId: account._id, requestId }))!;
  }
}

/** One of this account's videos. A wrong id, a deleted video and somebody else's video all give `undefined`. */
export async function findVideo(accountId: ObjectId, id: string) {
  if (!/^[0-9a-f]{24}$/.test(id)) return undefined;
  const { videos } = await database();
  return (await videos.findOne({ _id: new ObjectId(id), accountId, deletedAt: { $exists: false } })) ?? undefined;
}

/** The newest videos of this account. With `chosen`, a video only counts once an idea was picked for it. */
export async function listVideos(accountId: ObjectId, { chosen = false, limit = 30 } = {}) {
  const { videos } = await database();
  return videos.find({ accountId, deletedAt: { $exists: false }, ...(chosen && { "idea.angle": { $exists: true } }) }).sort({ updatedAt: -1 }).limit(limit).toArray();
}

/** Changes a video that is still an idea. A video that has moved on gives `undefined`. */
export async function changeIdea(video: WithId<VideoRecord>, { idea, ...rest }: VideoChange) {
  const { videos } = await database();
  const set = Object.fromEntries(Object.entries({ ...rest, "idea.angle": idea?.angle }).filter(([, value]) => value !== undefined));
  return (await videos.findOneAndUpdate(
    { _id: video._id, accountId: video.accountId, status: "idea", deletedAt: { $exists: false } },
    { $set: { ...set, updatedAt: new Date() } },
    { returnDocument: "after" },
  )) ?? undefined;
}

/** Replaces the topic of a video that has no ideas yet, for example after the first topic was refused. */
export async function changeTopic(video: WithId<VideoRecord>, topic: string) {
  const { videos } = await database();
  return (await videos.findOneAndUpdate(
    { _id: video._id, accountId: video.accountId, status: "idea", deletedAt: { $exists: false } },
    { $set: { "idea.topic": topic, title: titleFrom(topic), updatedAt: new Date() } },
    { returnDocument: "after" },
  )) ?? undefined;
}

/** The latest messages of the idea chat, oldest first. */
export async function ideaMessages(videoId: ObjectId, limit = 30) {
  const { messages } = await database();
  return (await messages.find({ videoId, place: "idea" }).sort({ _id: -1 }).limit(limit).toArray()).reverse();
}

/** Saves a question together with its answer, so a failed try leaves nothing behind. */
export async function saveIdeaAnswer(videoId: ObjectId, question: string, answer: { text: string; angles: Angle[] }) {
  const { messages, videos } = await database();
  const now = new Date();
  const asked: WithId<MessageRecord> = { _id: new ObjectId(), videoId, place: "idea", role: "user", text: question, createdAt: now };
  const answered: WithId<MessageRecord> = { _id: new ObjectId(), videoId, place: "idea", role: "assistant", ...answer, createdAt: now };
  await messages.insertMany([asked, answered]);
  await videos.updateOne({ _id: videoId }, { $set: { updatedAt: now } });
  return answered;
}

export function toVideo({ _id, title, status, targetSeconds, lengthChosen = false, voice, idea, currentVersionId, createdAt, updatedAt }: WithId<VideoRecord>): Video {
  return {
    id: _id.toHexString(), title, status, targetSeconds, lengthChosen, voice, idea,
    ...(currentVersionId && { versionId: currentVersionId.toHexString() }),
    createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString(),
  };
}

export function toMessage({ _id, role, text, angles }: WithId<MessageRecord>): Message {
  return { id: _id.toHexString(), role, text, ...(angles && { angles }) };
}
