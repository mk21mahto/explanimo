import { ApiError } from "@google/genai";
import { expect, test, vi } from "vitest";
import { toContent } from "@explanimo/shared/version-rules";
import { exampleScenes } from "./drawing-examples.ts";
import type { askGemini } from "./gemini.ts";
import { writeChange } from "./write-change.ts";

const content = toContent({ title: "Why habits stick", scenes: [0, 1].map((n) => ({ ...exampleScenes[n]!, id: `s${n + 1}` })) });
const [first, second] = content.scenes;
const sceneTimes = [{ sceneId: "s1", start: 0, end: 9 }, { sceneId: "s2", start: 9, end: 18 }];
const base = { kind: "change", reply: "", summary: "The jar is blue.", order: ["s1", "s2"], scenes: [], claims: [] };
const blue = { ...base, scenes: [{ ...first!, parts: first!.parts.map((part) => (part.id === "jar" ? { ...part, color: "green" } : part)) }] };
const flawed = { ...blue, summary: "Flawed.", scenes: [{ ...blue.scenes[0]!, moves: first!.moves.map((move) => ({ ...move, when: "never said" })) }] };
const status = (code: number) => new ApiError({ status: code, message: "PerDay" });
const silence = () => new TypeError("fetch failed");

/** Answers in place of Gemini, which no test may ask. */
async function run(...replies: unknown[]) {
  const asked: string[] = [], sent: string[] = [];
  const askAi = vi.fn(async (options: Parameters<typeof askGemini>[0]) => {
    expect(options.tries).toBe(1);
    expect(options.models).toHaveLength(1);
    asked.push(options.models![0]!.includes("3.5") ? "fast" : "other");
    sent.push(JSON.stringify(options.contents));
    const next = replies.shift();
    if (next instanceof ApiError || next instanceof TypeError) options.onBusy?.(options.models![0]!, "busy");
    if (next instanceof Error) throw next;
    return { value: next, text: JSON.stringify(next), model: "", usage: { inputTokens: 0, outputTokens: 0 } };
  });
  const result = await writeChange({
    apiKey: "none", request: "Make the jar blue", retryWait: 0, askAi: askAi as unknown as typeof askGemini,
    video: { topic: "Habits", content, sceneTimes, earlier: [{ request: "Before", answer: "I suggested red" }] },
  }).catch((error: unknown) => error);
  return { result, asked, sent };
}

test("one good answer costs one request, and the request holds the video and the chat", async () => {
  const { result, asked, sent } = await run(blue);
  expect(result).toMatchObject({ kind: "change", summary: "The jar is blue.", seconds: 18, content: { scenes: [{ id: "s1" }, second] } });
  expect(asked).toEqual(["fast"]);
  for (const text of ["Make the jar blue", "Scene 2:", "I suggested red"]) expect(sent[0]).toContain(text);
});

test("a flawed answer goes back once with the reason, and the better one counts", async () => {
  const better = await run(flawed, blue);
  expect(better.result).toMatchObject({ summary: "The jar is blue." });
  expect(better.sent[1]).toContain("is not in the narration");
  const same = await run(flawed, flawed, blue);
  expect(same.result).toMatchObject({ summary: "Flawed." });
  expect(same.asked).toHaveLength(2);
});

test("a question or something that is not possible comes back as an answer", async () => {
  expect((await run({ ...base, kind: "question", reply: "Shorter or simpler?" })).result).toEqual({ kind: "answer", text: "Shorter or simpler?" });
  const { result, asked } = await run(base, base, blue);
  expect(result).toMatchObject({ kind: "answer", text: expect.stringContaining("other words") });
  expect(asked).toHaveLength(2);
});

test("there are never more than three requests", async () => {
  expect((await run(status(503), status(503), status(503), blue)).asked).toEqual(["fast", "other", "fast"]);
  expect((await run(status(503), flawed, flawed, blue)).asked).toEqual(["fast", "other", "other"]);
  expect((await run(new SyntaxError("cut"), status(503), flawed, blue)).asked).toHaveLength(3);
  const failed = await run(status(503), status(503), status(503), blue);
  expect(failed.result).toMatchObject({ status: 503 });
});

test("a silent or used-up model is not asked again", async () => {
  expect((await run(silence(), silence(), blue)).asked).toEqual(["fast", "other"]);
  expect((await run(status(429), status(429), blue)).result).toMatchObject({ status: 429 });
  expect((await run(new Error("wrong key"), blue)).asked).toHaveLength(1);
});

test("a video that would be too long goes back, and is still shown if it stays so", async () => {
  const long = { ...base, summary: "Long.", scenes: [{ ...second!, narration: `${second!.narration} ${"so ".repeat(260)}`.trim() }] };
  const { result, sent } = await run(long, long);
  expect(sent[1]).toContain("At most 99 fit");
  expect((result as { seconds: number }).seconds).toBeGreaterThan(99);
});
