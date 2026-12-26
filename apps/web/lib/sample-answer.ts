import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "@google/genai";
import type { NextRequest } from "next/server";
import type { askGemini } from "@explanimo/services/gemini";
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

/**
 * For testing changes by chat without Gemini. `out/sample-answers/change.json` holds a list of answers, one for each request. `{ "status": 503 }` stands for an error.
 * It only counts at an address that starts with "qa.", so it never answers somebody who uses the app at the same time. There, Gemini is never asked.
 */
export async function sampleChange(request: NextRequest): Promise<typeof askGemini | undefined> {
  if (process.env.NODE_ENV === "production" || !request.headers.get("host")?.startsWith("qa.")) return undefined;
  const file = path.join(/* turbopackIgnore: true */ process.cwd(), "../../out/sample-answers/change.json");
  const answers: unknown[] = JSON.parse(await readFile(file, "utf8").catch(() => "[]"));
  return async (options) => {
    const model = options.models?.[0] ?? "sample", next = answers.shift() as { status?: number } | undefined;
    await new Promise((resolve) => setTimeout(resolve, 3000));
    if (next && !next.status) return { value: options.schema.parse(next), text: JSON.stringify(next), model, usage: { inputTokens: 0, outputTokens: 0 } };
    const error = new ApiError({ status: next?.status ?? 503, message: "A sample error" });
    options.onBusy?.(model, `status ${error.status}`, error);
    throw error;
  };
}
