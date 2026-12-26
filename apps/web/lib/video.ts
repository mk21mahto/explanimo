import type { VideoStatus } from "@explanimo/shared/video-rules";
import type { Scene, Status, Video } from "./sample-data";

/** 72 becomes 1:12. */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const totalSeconds = (scenes: Scene[]) => scenes.reduce((sum, scene) => sum + scene.seconds, 0);

/** The second at which each scene starts. */
export const startTimes = (scenes: Scene[]) => scenes.map((_, i) => totalSeconds(scenes.slice(0, i)));

/** The scene on screen at a moment. The very end belongs to the last scene. */
export function sceneAt(scenes: Scene[], second: number) {
  const next = startTimes(scenes).findIndex((start) => start > second);
  return next === -1 ? scenes.length - 1 : next - 1;
}

const screens: Record<Status, string> = {
  idea: "idea",
  storyboard: "storyboard",
  creating: "creating",
  ready: "review",
  posted: "publish?show=posted",
  needs_attention: "publish?show=unclear",
};

/** Opening a video always leads to the screen that matches its status. */
export const videoLink = ({ id, status }: Pick<Video, "id" | "status">) => `/videos/${id}/${screens[status]}`;

/** The same for the person's own videos. Making the video is the last step that is built for them. */
export function savedLink({ id, status }: { id: string; status: VideoStatus }) {
  const page = status === "idea" || status === "storyboard" ? status : status === "creating" || status === "needs_attention" ? "creating" : "review";
  return `/videos/${id}/${page}`;
}

/** "just now", "5 minutes ago", "yesterday" or "3 days ago". */
export function timeAgo(date: string, now = Date.now()) {
  const minutes = Math.floor((now - new Date(date).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  const words = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (minutes < 60) return words.format(-minutes, "minute");
  if (minutes < 24 * 60) return words.format(-Math.floor(minutes / 60), "hour");
  return words.format(-Math.floor(minutes / (24 * 60)), "day");
}

/** An id for a sample item or a request. crypto.randomUUID is missing when a phone opens the app over plain Wi-Fi. */
export const newId = () => `new-${Math.random().toString(36).slice(2)}`;
