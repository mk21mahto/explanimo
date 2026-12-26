import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { dropDraft, keepDraft, readDraft } from "./draft";

const page = "/videos/new/idea";
beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("a kept text returns only for the same account and page", () => {
  keepDraft("ann", page, "Why do cats purr?");
  expect(readDraft("bob", page)).toBe("");
  expect(readDraft("ann", "/videos/other/idea")).toBe("");
  expect(readDraft("ann", page)).toBe("Why do cats purr?");
});

test("signing out or a sent text forgets it", () => {
  keepDraft("ann", page, "Why do cats purr?");
  dropDraft();
  expect(readDraft("ann", page)).toBe("");
});

test("a browser without storage starts with an empty page", () => {
  vi.stubGlobal("sessionStorage", undefined);
  expect(() => keepDraft("ann", page, "Text")).not.toThrow();
  expect(readDraft("ann", page)).toBe("");
  expect(dropDraft).not.toThrow();
});
