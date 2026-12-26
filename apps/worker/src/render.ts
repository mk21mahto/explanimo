import { existsSync } from "node:fs";
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { makeCancelSignal, RenderInternals, renderMedia, selectComposition } from "@remotion/renderer";
import type { voiceTiming } from "@explanimo/motion/timing";
import type { Storyboard } from "@explanimo/shared/drawing";
import { joinSounds, loudest, readWav, toWav } from "./sound.ts";
import type { SavedVoice } from "./voice.ts";

type Timing = ReturnType<typeof voiceTiming>;

/** The video or its sound is not as it should be. */
export class BadVideo extends Error {
  override name = "BadVideo";
}

const ff = (bin: "ffmpeg" | "ffprobe", args: string[]) =>
  RenderInternals.callFf({ bin, args, indent: false, logLevel: "error", binariesDirectory: null, cancelSignal: undefined });

/** Uses the Chrome that is already on this computer, so nothing extra is downloaded. */
const chrome = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = existsSync(chrome) ? ({ browserExecutable: chrome, chromeMode: "chrome-for-testing" } as const) : {};

/** Puts the voices of all scenes into one sound file. */
async function makeSound(voices: (SavedVoice | undefined)[], timing: Timing, file: string) {
  const read = await Promise.all(voices.map(async (voice, i) => voice && { at: timing[i]!.voiceStart, ...(await readWav(voice.wav)) }));
  const sounds = read.filter((sound) => sound !== undefined);
  const rate = sounds[0]?.rate ?? 24_000;
  if (sounds.some((sound) => sound.rate !== rate)) throw new Error("The voices have different sample rates");
  await writeFile(file, toWav(joinSounds(sounds, rate, timing.at(-1)!.end), rate));
  return sounds.length > 0;
}

/** Makes the MP4: first the picture, then the sound is added. */
export async function makeVideoFile(options: {
  storyboard: Storyboard;
  timing: Timing;
  voices: (SavedVoice | undefined)[];
  temporary: string;
  signal: AbortSignal;
  onRendered: (part: number) => void;
}) {
  const { storyboard, timing, voices, temporary, signal, onRendered } = options;
  const [picture, sound, video] = ["picture.mp4", "sound.wav", "video.mp4"].map((name) => path.join(temporary, name)) as [string, string, string];
  const hasVoice = await makeSound(voices, timing, sound);

  const inputProps = { storyboard, timing };
  const { cancelSignal, cancel } = makeCancelSignal();
  signal.addEventListener("abort", cancel, { once: true });
  const serveUrl = await bundle({ entryPoint: path.join(import.meta.dirname, "../../../packages/motion/src/index.tsx"), outDir: path.join(temporary, "bundle") });
  const composition = await selectComposition({ serveUrl, id: "Story", inputProps, ...browser });
  signal.throwIfAborted();
  await renderMedia({
    composition, serveUrl, inputProps, codec: "h264", pixelFormat: "yuv420p", colorSpace: "bt709", muted: true,
    outputLocation: picture, cancelSignal, onProgress: ({ progress }) => onRendered(progress), ...browser,
  });
  signal.throwIfAborted();
  // Instagram and other apps play speech at about this loudness.
  const loudness = hasVoice ? ["-af", "loudnorm=I=-15:TP=-1.5:LRA=11"] : [];
  await ff("ffmpeg", ["-y", "-v", "error", "-i", picture, "-i", sound, "-map", "0:v", "-map", "1:a", "-c:v", "copy", ...loudness,
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", video]);
  return { video, hasVoice };
}

/** Checks the length, the size, the sound and the picture of a finished file, and takes the thumbnail from it. */
export async function checkVideo({ video, hasVoice, timing, temporary }: { video: string; hasVoice: boolean; timing: Timing; temporary: string }) {
  const seconds = timing.at(-1)!.end;
  const { stdout } = await ff("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", video]);
  const info = JSON.parse(stdout) as { format: { duration: string }; streams: { codec_type: string; width?: number; height?: number; duration?: string }[] };
  const picture = info.streams.find((stream) => stream.codec_type === "video"), sound = info.streams.find((stream) => stream.codec_type === "audio");
  if (picture?.width !== 1080 || picture.height !== 1920) throw new BadVideo("The picture has the wrong size");
  for (const [name, length] of [["video", info.format.duration], ["picture", picture.duration], ["sound", sound?.duration]] as const)
    if (!(Math.abs(Number(length) - seconds) < 0.25)) throw new BadVideo(`The ${name} is ${length} seconds long instead of ${seconds}`);

  const heard = path.join(temporary, "heard.wav");
  await ff("ffmpeg", ["-y", "-v", "error", "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", heard]);
  const { rate, samples } = await readWav(heard);
  for (const [i, { words, start, end }] of timing.entries())
    if (hasVoice && words.length && loudest(samples.slice(start * rate, end * rate)) < 0.05) throw new BadVideo(`Scene ${i + 1} is silent`);

  for (const [i, { end }] of timing.entries()) {
    const small = path.join(temporary, `small-${i}.raw`);
    await ff("ffmpeg", ["-y", "-v", "error", "-ss", String(end - 0.2), "-i", video, "-frames:v", "1", "-vf", "scale=36:64,format=gray", "-c:v", "rawvideo", "-f", "image2", "-update", "1", small]);
    const light = await readFile(small);
    if (light.length === 0 || Math.max(...light) - Math.min(...light) < 40) throw new BadVideo(`Scene ${i + 1} has no picture`);
  }

  const thumbnail = path.join(temporary, "thumbnail.jpg");
  await ff("ffmpeg", ["-y", "-v", "error", "-ss", String(timing[0]!.end - 0.2), "-i", video, "-frames:v", "1", "-vf", "scale=540:960", "-q:v", "3", "-update", "1", thumbnail]);
  return { thumbnail, seconds, bytes: (await stat(video)).size };
}
