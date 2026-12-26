import { expect, test } from "vitest";
import { titleFrom } from "@explanimo/shared/videos";
import { nextReset } from "./ideas.ts";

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
