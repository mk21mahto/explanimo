import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { voiceTiming } from "@explanimo/motion/timing";
import { joinSounds, loudest, readWav, toWav } from "./sound.ts";
import { spokenWords } from "./spoken.ts";
import { speakScenes } from "./voice.ts";

const spoken = (text: string) => spokenWords(text).map((word) => word.spoken.join(" ")).filter(Boolean).join(" ");

test("money is spoken the way people say it, and every written word is kept", () => {
  expect(spoken("It costs $100, or $5 million.")).toBe("It costs 100 dollars, or 5 million dollars.");
  expect(spoken("Only $1 or €2.50!")).toBe("Only 1 dollar or 2.50 euros!");
  expect(spoken("A $20-dollar US$ note")).toBe("A 20 dollars-dollar US$ note");
  expect(spokenWords("Yes — it’s 50%").map(({ text }) => text)).toEqual(["Yes", "—", "it’s", "50%"]);
  expect(spokenWords("Yes — it").map((word) => word.spoken.length)).toEqual([1, 0, 1]);
});

const scene = (narration: string, when: string[]) => ({
  id: narration, heading: "", narration, background: "light" as const, ground: "none" as const, parts: [],
  moves: when.map((cue) => ({ part: "a", do: "appear" as const, when: cue })),
});
const words = (text: string) => text.split(" ").map((word, i) => ({ text: word, start: i * 0.5, end: i * 0.5 + 0.4 }));

test("movements start at their spoken word, and scenes follow each other on whole frames", () => {
  const texts = ["A well-known idea grows", "", "The end"];
  const [first, silent, last] = voiceTiming(
    { title: "", scenes: [scene(texts[0]!, ["idea", "grows"]), scene("", ["gone"]), scene(texts[2]!, ["end"])] },
    [{ seconds: 2, words: words(texts[0]!) }, undefined, { seconds: 1, words: words(texts[2]!) }]) as [never, never, never] as ReturnType<typeof voiceTiming>;
  expect(first!.cues[0]).toBeCloseTo(first!.voiceStart + 1);
  expect(first!.cues[1]).toBe(first!.words[3]!.start);
  // The last movement can finish before the next scene.
  expect(first!.end - first!.cues[1]!).toBeGreaterThanOrEqual(1.1 - 1e-6);
  expect(silent!.start).toBe(first!.end);
  expect(silent!.end - silent!.start).toBeCloseTo(3, 1);
  expect(silent!.cues).toEqual([silent!.start]);
  expect(last!.end).toBeGreaterThan(last!.voiceStart + 2);
  for (const { end, voiceStart } of [first!, silent!, last!]) for (const time of [end, voiceStart]) expect(time * 30).toBeCloseTo(Math.round(time * 30), 6);
});

let folder: string;
beforeEach(async () => { process.env.EXPLANIMO_DATA = folder = await mkdtemp(path.join(tmpdir(), "explanimo-test-")); });
afterEach(() => rm(folder, { recursive: true }));

test("sounds land at their places in one track", async () => {
  const track = joinSounds([{ at: 0.5, samples: new Int16Array([1000, -16384]) }], 10, 1);
  expect([...track]).toEqual([0, 0, 0, 0, 0, 1000, -16384, 0, 0, 0]);
  expect(loudest(track)).toBe(0.5);
  await writeFile(path.join(folder, "a.wav"), toWav(track, 10));
  expect(await readWav(path.join(folder, "a.wav"))).toEqual({ rate: 10, samples: track });
  expect(() => joinSounds([{ at: 0.9, samples: track }], 10, 1)).toThrow("longer");
});

test("a scene whose words stay the same is not spoken again", async () => {
  const run = vi.fn(async (request: { scenes: { words: string[][]; wav: string }[] }, onScene: (line: { scene: number; seconds: number; times: [number, number][] }) => Promise<void>) => {
    for (const [i, { words, wav }] of request.scenes.entries()) {
      await writeFile(wav, "sound");
      await onScene({ scene: i, seconds: 1, times: words.map((_, k) => [k, k + 1]) });
    }
  });
  const done: number[] = [];
  const speak = (narrations: string[]) => speakScenes({
    videoId: "v", voice: "af_heart", narrations, temporary: folder, signal: new AbortController().signal, onScene: async (i) => void done.push(i), run: run as never,
  });
  const voices = await speak(["One two", " ", "Three"]);
  expect(voices[0]!.words).toEqual([{ text: "One", start: 0, end: 1 }, { text: "two", start: 1, end: 2 }]);
  expect(voices[1]).toBeUndefined();
  expect(done.toSorted()).toEqual([0, 1, 2]);
  await speak(["One two", "New words", "Three"]);
  expect(run).toHaveBeenCalledTimes(2);
  expect(run.mock.calls[1]![0].scenes.map(({ words }) => words)).toEqual([[["New"], ["words"]]]);
});
