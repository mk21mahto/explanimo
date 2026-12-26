import { ApiError } from "@google/genai";
import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { exampleScenes } from "./drawing-examples.ts";
import { askGemini } from "./gemini.ts";
import { writeDrawings } from "./write-drawings.ts";

// No test may send a real request: the free plan allows only a few a day.
vi.mock("./gemini.ts", () => ({ geminiModels: ["first", "second"], askGemini: vi.fn() }));
const ask = vi.mocked(askGemini);

const plan = { title: "A test", scenes: exampleScenes };
const answer = { value: plan, text: JSON.stringify(plan), model: "second", usage: { inputTokens: 1, outputTokens: 1 } };
const run = () => writeDrawings({ apiKey: "none", topic: "A test", scenes: exampleScenes.length, retryWait: 0 });
const overloaded = () => new ApiError({ status: 503, message: "overloaded" });
const usedUp = () => new ApiError({ status: 429, message: "used up" });
const silence = () => new TypeError("fetch failed");
const cutOff = () => new SyntaxError("Unexpected end of JSON input");

/** Remembers what was sent, because the list of messages grows afterwards. */
let sent: string[];
let asked: string[];
const reply = (...replies: unknown[]) =>
  ask.mockImplementation(async (options) => {
    sent.push(JSON.stringify(options.contents));
    // Each call must be exactly one request, or the count would be wrong.
    expect(options.tries).toBe(1);
    expect(options.models).toHaveLength(1);
    asked.push(options.models![0]!);
    const next = replies.shift();
    if (next instanceof ApiError && [429, 503].includes(next.status)) options.onBusy?.(options.models![0]!, `status ${next.status}`);
    if (next instanceof TypeError) options.onBusy?.(options.models![0]!, "no answer in time");
    if (next instanceof Error) throw next;
    return next as never;
  });

beforeEach(() => {
  ask.mockReset();
  sent = [];
  asked = [];
});

it("asks again with the reason when the answer is cut off or has the wrong shape", async () => {
  const wrongShape = z.object({ title: z.string() }).safeParse({}).error!;
  reply(cutOff(), wrongShape, answer);
  const result = await run();
  expect(result.passed).toBe(true);
  expect(result.attempts).toHaveLength(3);
  expect(sent[1]).toContain("not complete, valid JSON");
  expect(sent[2]).toContain("right shape: title");
});

it("stops after 3 answers that cannot be read", async () => {
  reply(cutOff(), cutOff(), cutOff(), answer);
  await expect(run()).rejects.toThrow(SyntaxError);
  expect(sent).toHaveLength(3);
});

it("keeps an earlier plan with small problems when a later answer is broken", async () => {
  const flawed = { ...plan, scenes: plan.scenes.map((scene) => ({ ...scene, heading: "A heading that is much too long" })) };
  reply({ ...answer, value: flawed }, cutOff(), cutOff());
  const result = await run();
  expect(result.passed).toBe(false);
  expect(result.storyboard.title).toBe("A test");
  expect(sent).toHaveLength(3);
});

it("does not ask again after another kind of error", async () => {
  reply(new Error("The key is wrong"), answer);
  await expect(run()).rejects.toThrow("The key is wrong");
  expect(sent).toHaveLength(1);
});

const flawedAnswer = { ...answer, value: { ...plan, scenes: plan.scenes.map((scene) => ({ ...scene, heading: "A heading that is much too long" })) } };

it("tries an overloaded model once more, then uses the next one and never goes back", async () => {
  reply(overloaded(), overloaded(), flawedAnswer, answer);
  const result = await run();
  expect(asked).toEqual(["first", "first", "second", "second"]);
  expect(result).toMatchObject({ passed: true, model: "second", requests: 4 });
});

it("gives a model that has answered a new second try", async () => {
  reply(overloaded(), flawedAnswer, overloaded(), answer);
  expect(await run()).toMatchObject({ passed: true, model: "first", requests: 4 });
  expect(asked).toEqual(["first", "first", "first", "first"]);
});

it("stops when every model is overloaded", async () => {
  reply(overloaded(), overloaded(), overloaded(), overloaded(), answer);
  await expect(run()).rejects.toThrow("overloaded");
  expect(asked).toEqual(["first", "first", "second", "second"]);
});

it("does not ask a used-up model again", async () => {
  reply(usedUp(), answer);
  expect((await run()).requests).toBe(2);
  expect(asked).toEqual(["first", "second"]);
});

it("never sends more than 5 requests and keeps the best plan", async () => {
  reply(overloaded(), flawedAnswer, overloaded(), cutOff(), overloaded(), answer);
  const result = await run();
  expect(asked).toHaveLength(5);
  expect(result).toMatchObject({ passed: false, requests: 5 });
});

it("goes on with the next model at once when one stays silent, and asks the last one twice", async () => {
  reply(silence(), silence(), answer);
  expect((await run()).requests).toBe(3);
  expect(asked).toEqual(["first", "second", "second"]);
});
