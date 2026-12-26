import { expect, test } from "vitest";
import type { Scene } from "./sample-data";
import { byteRange } from "./byte-range";
import { clock, savedLink, sceneAt, startTimes, videoLink } from "./video";

const scenes = [6, 8, 10].map((seconds, i): Scene => ({ id: `s${i}`, title: "", narration: "", moves: "", seconds, art: "wave" }));

test("times are shown as minutes and seconds", () => {
  expect([0, 9.9, 58, 72].map(clock)).toEqual(["0:00", "0:09", "0:58", "1:12"]);
});

test("each moment belongs to one scene", () => {
  expect(startTimes(scenes)).toEqual([0, 6, 14]);
  expect([0, 5.9, 6, 13.9, 14, 24].map((second) => sceneAt(scenes, second))).toEqual([0, 0, 1, 1, 2, 2]);
});

test("a video opens on the screen for its status", () => {
  expect(videoLink({ id: "a", status: "ready" })).toBe("/videos/a/review");
  expect(videoLink({ id: "a", status: "needs_attention" })).toBe("/videos/a/publish?show=unclear");
});

test("the person's own video opens on the last step that is built for it", () => {
  const pages = (["idea", "storyboard", "creating", "needs_attention", "ready"] as const).map((status) => savedLink({ id: "a", status }));
  expect(pages).toEqual(["idea", "storyboard", "creating", "creating", "review"].map((page) => `/videos/a/${page}`));
});

test("players can ask for a part of a file", () => {
  expect(byteRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
  expect(byteRange("bytes=90-", 100)).toEqual({ start: 90, end: 99 });
  expect(byteRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
  expect(byteRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
  expect(byteRange("bytes=100-", 100)).toBe("outside");
  for (const wrong of [null, "", "bytes=-", "bytes=5-2", "bytes=0-1,5-6", "items=0-1"]) expect(byteRange(wrong, 100)).toBeUndefined();
});
