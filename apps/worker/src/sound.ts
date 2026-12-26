import { readFile } from "node:fs/promises";

/** The samples of a WAV file with one channel of 16-bit sound, as this app and FFmpeg write it. */
export async function readWav(file: string) {
  const bytes = await readFile(file);
  if (bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WAVE") throw new Error("This is not a WAV file");
  let rate = 0;
  for (let at = 12; at + 8 <= bytes.length;) {
    const name = bytes.toString("latin1", at, at + 4), size = bytes.readUInt32LE(at + 4), from = at + 8;
    if (name === "fmt ") {
      if (bytes.readUInt16LE(from) !== 1 || bytes.readUInt16LE(from + 2) !== 1 || bytes.readUInt16LE(from + 14) !== 16) throw new Error("This WAV file has another format");
      rate = bytes.readUInt32LE(from + 4);
    }
    // A program that writes to a stream does not know the size, so it names a too big one.
    if (name === "data") {
      const end = Math.min(bytes.length, from + size);
      return { rate, samples: Int16Array.from({ length: Math.floor((end - from) / 2) }, (_, i) => bytes.readInt16LE(from + i * 2)) };
    }
    at = from + size + (size % 2);
  }
  throw new Error("This WAV file has no sound");
}

/** Puts the sounds at their places in a track of this length, with silence between them. */
export function joinSounds(sounds: { at: number; samples: Int16Array }[], rate: number, seconds: number) {
  const track = new Int16Array(Math.round(seconds * rate));
  for (const { at, samples } of sounds) {
    const from = Math.round(at * rate);
    if (from + samples.length > track.length) throw new Error("A voice is longer than the video");
    track.set(samples, from);
  }
  return track;
}

export function toWav(samples: Int16Array, rate: number) {
  const file = Buffer.alloc(44 + samples.length * 2);
  file.write("RIFF", 0, "latin1");
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8, "latin1");
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36, "latin1");
  file.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, i) => file.writeInt16LE(sample, 44 + i * 2));
  return file;
}

/** The loudest sample, from 0 to 1. */
export const loudest = (samples: Int16Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0) / 32768;
