import { expect, test } from "vitest";
import type { Scene } from "./sample-data";
import { clock, sceneAt, startTimes, videoLink } from "./video";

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
