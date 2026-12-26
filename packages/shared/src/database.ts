import { MongoClient, type Collection, type Db, type ObjectId } from "mongodb";
import type { Defaults, Pronunciation } from "./account-rules.ts";
import type { SavedFile } from "./files.ts";
import type { ChangeState, JobStep, JobState, SceneTime, VersionContent, VoiceProgress } from "./version-rules.ts";
import type { Angle, Idea, VideoStatus } from "./video-rules.ts";

export type AccountRecord = {
  /** In lower case. */
  email: string;
  /** Made by hashPassword. The password itself is never saved. */
  passwordHash: string;
  name: string;
  timeZone: string;
  defaults: Defaults;
  pronunciations: Pronunciation[];
  /** Only present on an account that is switched off. */
  disabledAt?: Date;
  lastSignInAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionRecord = {
  accountId: ObjectId;
  tokenHash: string;
  device: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
};

/** Counts recent tries, to stop password guessing. The id and `about` are hashes, never an email or address. */
export type SignInTryRecord = { _id: string; about: string; count: number; expiresAt: Date };

export type VideoRecord = {
  accountId: ObjectId;
  /** Sent by the browser, so that a double click makes one video. */
  requestId: string;
  title: string;
  status: VideoStatus;
  targetSeconds: Defaults["targetSeconds"];
  /** The person set the length, so another idea does not change it. */
  lengthChosen?: boolean;
  voice: Defaults["voice"];
  idea: Idea;
  /** The version the screens show. */
  currentVersionId?: ObjectId;
  lastVersionNumber: number;
  createdAt: Date;
  updatedAt: Date;
  /** In the bin since this date. */
  deletedAt?: Date;
};

export type MessageRecord = {
  videoId: ObjectId;
  /** The version on screen when this was written. Only for the chat about a finished video. */
  versionId?: ObjectId;
  place: "idea" | "review";
  role: "user" | "assistant";
  text: string;
  angles?: Angle[];
  /** A suggested change. Nothing happens until the person says yes. `seconds` is how long the video will be, and `content` is all of the new version. */
  change?: { state: ChangeState; summary: string; content: VersionContent; seconds: number; resultVersionId?: ObjectId };
  createdAt: Date;
};

export type VersionRecord = VersionContent & {
  videoId: ObjectId;
  number: number;
  /** The version it was made from. */
  basedOn?: ObjectId;
  source: "storyboard" | "edit" | "change";
  /** What a change by chat did, in one sentence. */
  summary?: string;
  /** A locked version is approved and never changes. */
  state: "draft" | "locked";
  /** Goes up with each autosave, so that an older tab cannot overwrite a newer one. */
  saveNumber: number;
  targetSeconds: Defaults["targetSeconds"];
  voice: Defaults["voice"];
  estimatedSeconds: number;
  lockedAt?: Date;
  /** The finished video. */
  result?: { videoFile: SavedFile; thumbnailFile: SavedFile; bytes: number; seconds: number; sceneTimes: SceneTime[]; renderedAt: Date };
  createdAt: Date;
  updatedAt: Date;
};

export type JobRecord = {
  videoId: ObjectId;
  /** The version this job made, or the one it makes a video from. */
  versionId?: ObjectId;
  kind: "write_storyboard" | "apply_change" | "make_video";
  /** The request behind an `apply_change` job, or the suggestion that a `make_video` job carries out. */
  messageId?: ObjectId;
  state: JobState;
  /** True while queued or running. */
  active: boolean;
  /** Set while a video is being made. Only one job can hold it, so only one video is made at a time. */
  slot?: "video";
  currentStep?: JobStep;
  sceneProgress?: { sceneId: string; voice: VoiceProgress }[];
  /** How much of the picture is made, from 0 to 1. */
  rendered?: number;
  lastProgressAt: Date;
  error?: { code: "declined" | "service_limit" | "service_down" | "voice_missing" | "too_long" | "internal"; resetsAt?: string };
  createdAt: Date;
  finishedAt?: Date;
};

export type Database = {
  client: MongoClient;
  db: Db;
  accounts: Collection<AccountRecord>;
  sessions: Collection<SessionRecord>;
  signInTries: Collection<SignInTryRecord>;
  videos: Collection<VideoRecord>;
  messages: Collection<MessageRecord>;
  versions: Collection<VersionRecord>;
  jobs: Collection<JobRecord>;
};

async function connect(): Promise<Database> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is not filled in");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    // Tests set their own name, which keeps them away from real data.
    const db = client.db(process.env.MONGODB_DATABASE || "explanimo");
    const accounts = db.collection<AccountRecord>("accounts");
    const sessions = db.collection<SessionRecord>("sessions");
    const signInTries = db.collection<SignInTryRecord>("signInTries");
    const videos = db.collection<VideoRecord>("videos");
    const messages = db.collection<MessageRecord>("messages");
    const versions = db.collection<VersionRecord>("versions");
    const jobs = db.collection<JobRecord>("jobs");
    // Creating an index that already exists does nothing.
    await Promise.all([
      accounts.createIndex({ email: 1 }, { unique: true }),
      sessions.createIndex({ tokenHash: 1 }, { unique: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      sessions.createIndex({ accountId: 1 }),
      signInTries.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      videos.createIndex({ accountId: 1, updatedAt: -1 }),
      videos.createIndex({ accountId: 1, requestId: 1 }, { unique: true }),
      messages.createIndex({ videoId: 1, _id: -1 }),
      versions.createIndex({ videoId: 1, number: -1 }, { unique: true }),
      jobs.createIndex({ videoId: 1 }, { unique: true, partialFilterExpression: { active: true } }),
      jobs.createIndex({ videoId: 1, _id: -1 }),
      jobs.createIndex({ slot: 1 }, { unique: true, partialFilterExpression: { slot: { $exists: true } } }),
    ]);
    return { client, db, accounts, sessions, signInTries, videos, messages, versions, jobs };
  } catch (error) {
    await client.close();
    throw error;
  }
}

// Kept on globalThis, so that a code reload in development does not open more connections.
const store = globalThis as { explanimoDatabase?: Promise<Database> };

/** The one shared connection. A failed attempt is forgotten, so the next request tries again. */
export function database(): Promise<Database> {
  store.explanimoDatabase ??= connect().catch((error: unknown) => {
    store.explanimoDatabase = undefined;
    throw error;
  });
  return store.explanimoDatabase;
}

export async function closeDatabase() {
  const open = await store.explanimoDatabase;
  store.explanimoDatabase = undefined;
  await open?.client.close();
}
