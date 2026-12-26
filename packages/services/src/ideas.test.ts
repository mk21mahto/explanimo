import { ApiError } from "@google/genai";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { titleFrom } from "@explanimo/shared/videos";
import { nextReset, suggestIdeas } from "./ideas.ts";

const generateContentStream = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async (original) => ({
  ...(await original<object>()),
  GoogleGenAI: class { models = { generateContentStream }; },
}));
beforeEach(() => {
  generateContentStream.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers();
});
afterEach(() => void vi.useRealTimers());

const crowded = () => new ApiError({ status: 503, message: "high demand" });
async function* threeIdeas() {
  const ideas = [1, 2, 3].map((n) => ({ title: `Idea ${n}`, hook: "Hook", mainPoint: "Point", seconds: 30 }));
  yield { candidates: [{ content: { parts: [{ text: JSON.stringify({ declined: false, reply: "", ideas }) }] } }] };
}
const ask = async () => {
  const result = suggestIdeas({ apiKey: "test", messages: [{ role: "user", text: "GPS" }] }).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(5000);
  return result;
};
const asked = () => generateContentStream.mock.calls.map(([{ model }]) => model);
const both = ["gemini-3.5-flash", "gemini-3.8-flash"];

test("while both models are overloaded, they are asked once more after a pause", async () => {
  generateContentStream.mockRejectedValueOnce(crowded()).mockRejectedValueOnce(crowded()).mockResolvedValueOnce(threeIdeas());
  expect(await ask()).toMatchObject({ angles: [{ title: "Idea 1" }, {}, {}] });
  expect(asked()).toEqual([...both, both[0]]);
});

test("after the second round it stops, so one click never costs more than four requests", async () => {
  generateContentStream.mockImplementation(async () => { throw crowded(); });
  expect(await ask()).toMatchObject({ code: "service_down" });
  expect(asked()).toEqual([...both, ...both]);
});

test("a silent model is not asked in the second round, and two silent ones cause none", async () => {
  const silent = () => Object.assign(new Error("This operation was aborted"), { name: "AbortError" });
  generateContentStream.mockRejectedValueOnce(silent()).mockRejectedValueOnce(crowded()).mockResolvedValueOnce(threeIdeas());
  expect(await ask()).toMatchObject({ angles: [{}, {}, {}] });
  expect(asked()).toEqual([...both, both[1]]);

  vi.setSystemTime(Date.now() + 60 * 60_000);
  generateContentStream.mockReset().mockImplementation(async () => { throw silent(); });
  expect(await ask()).toMatchObject({ code: "service_down" });
  expect(asked()).toEqual(both);
});

test("the daily limit starts again at midnight in California, in winter and summer", () => {
  expect(nextReset(new Date("2026-12-25T17:52:00Z")).toISOString()).toBe("2026-12-26T08:00:00.000Z");
  expect(nextReset(new Date("2026-07-01T06:59:00Z")).toISOString()).toBe("2026-07-01T07:00:00.000Z");
  expect(nextReset(new Date("2026-12-26T08:00:00Z")).toISOString()).toBe("2026-12-27T08:00:00.000Z");
});

test("a title is the first line, cut without breaking a letter", () => {
  expect(titleFrom("  How do planes fly?\nSome notes")).toBe("How do planes fly?");
  const long = titleFrom("🛰️".repeat(80));
  expect(long.length).toBeLessThanOrEqual(100);
  // Throws if half a letter is left over.
  expect(() => encodeURIComponent(long)).not.toThrow();
});
