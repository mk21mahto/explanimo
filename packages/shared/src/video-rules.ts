import { z } from "zod";
import { videoSettings, type Defaults } from "./account-rules.ts";

/** The longest topic, pasted notes or chat message. */
export const maxText = 10_000;
/** A title longer than this is cut. */
export const maxTitle = 100;

const text = z.string().trim().min(1).max(maxText);
const { targetSeconds, voice } = videoSettings.shape;

/** One suggested way to explain the topic. */
export const angle = z.strictObject({
  title: z.string().trim().min(1).max(maxTitle),
  hook: z.string().trim().min(1).max(300),
  mainPoint: z.string().trim().min(1).max(300),
  seconds: targetSeconds,
});
export type Angle = z.infer<typeof angle>;

/** What `POST /api/videos` accepts. */
export const newVideo = z.strictObject({
  requestId: z.string().min(8).max(100),
  topic: text,
  targetSeconds: targetSeconds.optional(),
  voice: voice.optional(),
});
export type NewVideo = z.infer<typeof newVideo>;

/** What `PATCH /api/videos/[id]` accepts. */
export const videoChange = z.strictObject({
  title: z.string().trim().min(1).max(maxTitle).optional(),
  targetSeconds: targetSeconds.optional(),
  lengthChosen: z.boolean().optional(),
  voice: voice.optional(),
  idea: z.strictObject({ angle }).optional(),
});
export type VideoChange = z.infer<typeof videoChange>;

/** What `POST /api/videos/[id]/chat` accepts. */
export const chatRequest = z.strictObject({ text });

/** What `POST /api/videos/[id]/undo` accepts. */
export const undoRequest = z.strictObject({ versionId: z.string().regex(/^[0-9a-f]{24}$/) });

export type VideoStatus = "idea" | "storyboard" | "creating" | "ready" | "publishing" | "posted" | "needs_attention";
export type Idea = { topic: string; angle?: Angle };

/** A video and a message as the browser sees them. */
export type Video = {
  id: string;
  title: string;
  status: VideoStatus;
  targetSeconds: Defaults["targetSeconds"];
  /** The person set the length, so another idea does not change it. */
  lengthChosen: boolean;
  voice: Defaults["voice"];
  idea: Idea;
  /** The version the screens show. */
  versionId?: string;
  createdAt: string;
  updatedAt: string;
};
export type Message = { id: string; role: "user" | "assistant"; text: string; angles?: Angle[] };
