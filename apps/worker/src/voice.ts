import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import type { SceneVoice } from "@explanimo/motion/timing";
import { dataFolder, findFile, saveFile } from "@explanimo/shared/files";
import { spokenWords } from "./spoken.ts";

/** Goes up when the same words would sound or be timed differently, so that old sounds are not used again. */
const recipe = "kokoro-1.0/1";

const voiceFolder = () => path.join(dataFolder(), "voice");
export const python = () => path.join(voiceFolder(), "python", "bin", "python");

/** The voice was never installed on this computer, or only half of it. */
export class VoiceMissing extends Error {
  override name = "VoiceMissing";
}

export type SavedVoice = SceneVoice & { wav: string };

type Line = { scene: number; seconds: number; times: [number, number][] };

/** Runs the Python script, which loads the voice once and then speaks one scene after the other. */
async function runKokoro(request: object, onScene: (line: Line) => Promise<void>, signal: AbortSignal) {
  const files = [python(), ...["kokoro-v1.0.onnx", "voices-v1.0.bin"].map((name) => path.join(voiceFolder(), name))];
  if (!files.every((file) => existsSync(file))) throw new VoiceMissing("Run npm run voice:setup first");
  const child = spawn(python(), [path.join(import.meta.dirname, "../python/voice.py"), voiceFolder()], { signal, stdio: ["pipe", "pipe", "pipe"] });
  let complaint = "";
  child.stderr.on("data", (text) => (complaint = (complaint + text).slice(-2000)));
  const ended = new Promise<number | null>((resolve, reject) => child.on("error", reject).on("close", resolve));
  ended.catch(() => {});
  child.stdin.on("error", () => {});
  child.stdin.end(JSON.stringify(request));
  for await (const line of createInterface({ input: child.stdout })) await onScene(JSON.parse(line));
  const code = await ended;
  if (code !== 0) throw new Error(`The voice stopped with code ${code}: ${complaint.trim()}`);
}

/**
 * Speaks every scene that has words. A scene whose words were spoken before finds its saved sound, and nothing is made again.
 * `onScene` hears about each finished scene, by its place in the list.
 */
export async function speakScenes(options: {
  videoId: string;
  voice: string;
  narrations: string[];
  temporary: string;
  signal: AbortSignal;
  onScene: (index: number) => Promise<void>;
  run?: typeof runKokoro;
}): Promise<(SavedVoice | undefined)[]> {
  const { videoId, voice, narrations, temporary, signal, onScene, run = runKokoro } = options;
  const scenes = narrations.map((narration, index) => {
    const words = spokenWords(narration);
    const fingerprint = createHash("sha256").update(JSON.stringify([recipe, voice, words])).digest("hex").slice(0, 32);
    return { index, words, name: `videos/${videoId}/voice/${fingerprint}`, silent: words.every(({ spoken }) => spoken.length === 0) };
  });
  const voices = new Array<SavedVoice | undefined>(narrations.length).fill(undefined);
  const missing: typeof scenes = [];
  for (const scene of scenes) {
    const [wav, json] = scene.silent ? [] : await Promise.all([findFile(`${scene.name}.wav`), findFile(`${scene.name}.json`)]);
    if (wav && json) voices[scene.index] = { ...(JSON.parse(await readFile(json, "utf8")) as SceneVoice), wav };
    if (scene.silent || voices[scene.index]) await onScene(scene.index);
    else missing.push(scene);
  }
  if (missing.length === 0) return voices;

  const wavOf = (at: number) => path.join(temporary, `voice-${at}.wav`);
  await run(
    { voice, scenes: missing.map(({ words }, at) => ({ words: words.map(({ spoken }) => spoken), wav: wavOf(at) })) },
    async ({ scene: at, seconds, times }) => {
      const { index, name, words } = missing[at]!;
      const result: SceneVoice = { seconds, words: words.map(({ text }, i) => ({ text, start: times[i]![0], end: times[i]![1] })) };
      const json = path.join(temporary, `voice-${at}.json`);
      await writeFile(json, JSON.stringify(result));
      await saveFile(wavOf(at), `${name}.wav`);
      // The times come last, so a sound without them is made again.
      await saveFile(json, `${name}.json`);
      voices[index] = { ...result, wav: (await findFile(`${name}.wav`))! };
      await onScene(index);
    },
    signal,
  );
  if (missing.some(({ index }) => !voices[index])) throw new Error("The voice left out a scene");
  return voices;
}
