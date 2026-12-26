import "server-only";
import type { WithId } from "mongodb";
import { compareScenes, isTooLong, type SceneChange } from "@explanimo/shared/change-rules";
import { changeMessages } from "@explanimo/shared/changes";
import type { JobRecord, MessageRecord, VersionRecord } from "@explanimo/shared/database";
import type { VersionScene } from "@explanimo/shared/version-rules";
import type { ShownError } from "./api";
import { toJob, type Job } from "./jobs";

/** The requests that got an answer, with that answer. Gemini reads them, so that a short reply such as "the second one" makes sense. */
export function answeredRequests(messages: WithId<MessageRecord>[]) {
  return messages.flatMap(({ role, text, change }, i) => {
    const asked = messages[i - 1];
    if (role !== "assistant" || asked?.role !== "user") return [];
    return [{ request: asked.text, answer: change ? `I suggested this, and it was not used: ${change.summary}` : text }];
  });
}

export type ReviewChat = {
  request?: string;
  /** Only while it runs or after it failed. */
  job?: Job;
  answer?: string;
  /** The message that holds the answer. */
  id?: string;
  suggestion?: {
    id: string;
    summary: string;
    note?: string;
    changes: (SceneChange & { scene?: VersionScene })[];
    moved: boolean;
    /** How many scenes stay as they are. */
    same: number;
    claims: { id: string; says: string; reason: string }[];
    seconds: number;
    tooLong: boolean;
    /** Why the last try to make this version failed. */
    failed: ShownError | null;
  };
};

/** What the chat beside a finished video shows: what is being worked out, what went wrong, a suggestion or an answer. */
export async function reviewChat(version: WithId<VersionRecord>, latest?: WithId<JobRecord>): Promise<ReviewChat> {
  const messages = await changeMessages(version);
  const job = latest?.kind === "apply_change" && latest.versionId?.equals(version._id) ? latest : undefined;
  if (job && (job.active || job.state === "failed")) {
    const request = messages.find(({ _id }) => job.messageId?.equals(_id))?.text ?? "";
    return { request, job: toJob(job) };
  }
  const answered = messages.at(-1), request = messages.at(-2)?.role === "user" ? messages.at(-2)!.text : "";
  if (answered?.role !== "assistant") return {};
  const { text, change } = answered;
  if (!change) return { request, answer: text, id: answered._id.toHexString() };
  if (change.state !== "proposed") return {};

  const { scenes, claims } = change.content;
  const known = new Set(version.claims.map(({ id }) => id));
  const failed = latest?.kind === "make_video" && latest.state === "failed" && latest.messageId?.equals(answered._id) ? toJob(latest).error : null;
  const { changes, moved } = compareScenes(version.scenes, scenes);
  return {
    request,
    suggestion: {
      id: answered._id.toHexString(), summary: change.summary, ...(text !== change.summary && { note: text }),
      changes: changes.map((one) => ({ ...one, scene: scenes.find(({ id }) => id === one.id) })), moved,
      same: scenes.length - changes.filter(({ kind }) => kind !== "removed").length,
      claims: claims.filter(({ id }) => !known.has(id)).map(({ id, text: says, reason }) => ({ id, says, reason })),
      seconds: change.seconds, tooLong: isTooLong(change.seconds), failed,
    },
  };
}
