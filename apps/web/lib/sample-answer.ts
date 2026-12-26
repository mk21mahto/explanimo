import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storyboardSchema, tidyScene } from "@explanimo/shared/drawing";

/**
 * For testing without Gemini: while this file exists, every new storyboard is a copy of it. Git ignores the folder.
 * A storyboard saved by `npm run drawing-test` can be copied there. The finished app never looks for it.
 */
export async function sampleStoryboard() {
  if (process.env.NODE_ENV === "production") return undefined;
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), "../../out/sample-answers/storyboard.json");
  const text = await readFile(file, "utf8").catch(() => undefined);
  if (!text) return undefined;
  const saved = JSON.parse(text);
  const storyboard = storyboardSchema.parse(saved.storyboard ?? saved);
  return { ...storyboard, scenes: storyboard.scenes.map(tidyScene) };
}
