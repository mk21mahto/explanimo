import { MongoClient, type Collection, type Db, type ObjectId } from "mongodb";
import type { Defaults, Pronunciation } from "./account-rules.ts";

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

/** An email that may create an account. The id is the email, in lower case. */
export type AllowedEmailRecord = { _id: string; addedAt: Date };

export type Database = {
  client: MongoClient;
  db: Db;
  accounts: Collection<AccountRecord>;
  sessions: Collection<SessionRecord>;
  signInTries: Collection<SignInTryRecord>;
  allowedEmails: Collection<AllowedEmailRecord>;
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
    const allowedEmails = db.collection<AllowedEmailRecord>("allowedEmails");
    // Creating an index that already exists does nothing.
    await Promise.all([
      accounts.createIndex({ email: 1 }, { unique: true }),
      sessions.createIndex({ tokenHash: 1 }, { unique: true }),
      sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      sessions.createIndex({ accountId: 1 }),
      signInTries.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]);
    return { client, db, accounts, sessions, signInTries, allowedEmails };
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
