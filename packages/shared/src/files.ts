import { createReadStream } from "node:fs";
import { copyFile, mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";

/** A file as the database knows it: its name, and which store holds it. Another store, such as Vercel Blob, can be added here later. */
export type SavedFile = { store: "mac"; name: string };

/** Everything that is too big for the database. Git ignores this folder. The app sets the variable itself, and scripts find the folder from here. */
export const dataFolder = () => process.env.EXPLANIMO_DATA || path.join(import.meta.dirname, "../../../data");

function place(name: string) {
  const folder = path.join(dataFolder(), "files"), full = path.join(folder, name);
  if (!full.startsWith(folder + path.sep)) throw new Error("This file name leaves the folder");
  return full;
}

/** Saves a finished file under its name. Readers never see half a file. */
export async function saveFile(from: string, name: string): Promise<SavedFile> {
  const to = place(name), part = `${to}.${process.pid}.part`;
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, part);
  await rename(part, to);
  return { store: "mac", name };
}

/** Where a saved file can be read on this computer, or `undefined` if it does not exist. */
export async function findFile(name: string) {
  const full = place(name);
  return (await stat(full).catch(() => undefined))?.isFile() ? full : undefined;
}

/** Opens a saved file. `read` gives all of it, or only the bytes from `start` to `end`. */
export async function openFile({ name }: SavedFile) {
  const full = place(name), info = await stat(full).catch(() => undefined);
  return info?.isFile() ? { size: info.size, read: (range?: { start: number; end: number }) => createReadStream(full, range) } : undefined;
}

export const deleteFile = ({ name }: SavedFile) => rm(place(name), { force: true });
