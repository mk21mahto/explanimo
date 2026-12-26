import { beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { askGemini, RefusedError } from "./gemini.ts";

const generateContentStream = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async (original) => ({
  ...(await original<object>()),
  GoogleGenAI: class { models = { generateContentStream }; },
}));
beforeEach(() => generateContentStream.mockReset());

/** An answer arrives in pieces, and may break off with an error. */
async function* pieces(list: object[], error?: Error) {
  yield* list;
  if (error) throw error;
}
const says = (text: string, more = {}) => ({ candidates: [{ content: { parts: [{ text, ...more }] } }] });

const ask = () => askGemini({ apiKey: "test", instructions: "", contents: [], schema: z.object({ word: z.string() }), models: ["one", "two"] });

test("a topic that Google blocks is refused after one request", async () => {
  for (const answer of [{ promptFeedback: { blockReason: "PROHIBITED_CONTENT" } }, { candidates: [{ finishReason: "SAFETY" }] }]) {
    generateContentStream.mockReset().mockResolvedValue(pieces([answer]));
    await expect(ask()).rejects.toBeInstanceOf(RefusedError);
    expect(generateContentStream).toHaveBeenCalledTimes(1);
  }
});

test("a normal answer is read, and an empty one is not called a refusal", async () => {
  generateContentStream.mockResolvedValueOnce(pieces([
    says("I am thinking", { thought: true }), says('{"word":'), says('"hello"}'),
    { candidates: [{ finishReason: "STOP" }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 3, thoughtsTokenCount: 4 } },
  ]));
  expect(await ask()).toMatchObject({ value: { word: "hello" }, model: "one", usage: { inputTokens: 5, outputTokens: 7 } });
  generateContentStream.mockResolvedValueOnce(pieces([{ candidates: [{ finishReason: "MAX_TOKENS" }] }]));
  await expect(ask()).rejects.not.toBeInstanceOf(RefusedError);
});

test("a connection that breaks in the middle counts as busy, and the reason is told", async () => {
  const cut = new TypeError("terminated", { cause: Object.assign(new Error("read"), { code: "ECONNRESET" }) });
  generateContentStream.mockResolvedValueOnce(pieces([says('{"wo')], cut)).mockResolvedValueOnce(pieces([says('{"word":"hello"}')]));
  const reasons: string[] = [];
  const answer = await askGemini({ apiKey: "test", instructions: "", contents: [], schema: z.object({ word: z.string() }), models: ["one", "two"], tries: 1, onBusy: (model, reason) => reasons.push(`${model}: ${reason}`) });
  expect(answer).toMatchObject({ value: { word: "hello" }, model: "two" });
  expect(reasons).toEqual(["one: no answer in time, ECONNRESET, 1 pieces in 0 s"]);
});

test("an answer that ends too early is a broken answer, not a busy model", async () => {
  generateContentStream.mockResolvedValueOnce(pieces([says('{"word":"hel')]));
  const onBusy = vi.fn();
  await expect(askGemini({ apiKey: "test", instructions: "", contents: [], schema: z.object({ word: z.string() }), models: ["one", "two"], onBusy })).rejects.toBeInstanceOf(SyntaxError);
  expect(generateContentStream).toHaveBeenCalledTimes(1);
  expect(onBusy).not.toHaveBeenCalled();
});
