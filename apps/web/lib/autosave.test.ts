import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Version, VersionContent } from "@explanimo/shared/version-rules";
import { Autosave } from "./autosave";
import { Problem } from "./send";

/** A server that keeps one version and follows the rules of `PATCH /api/versions/[id]`. */
let server: { saveNumber: number; content: string };
let store: Map<string, string>;
/** What happens to the next saves: the request or its answer gets lost. */
let trouble: ("request lost" | "answer lost")[];
let sent: string[];

const text = (words: string): VersionContent => ({ scenes: [], claims: [{ id: "c1", sceneId: "s", text: words, reason: "", state: "open" }] });
const words = (content: VersionContent) => content.claims[0]!.text;
const fail = (code?: string) => { throw Object.assign(new Problem(code ?? "offline"), { code }); };

const send = async (_method: string, _path: string, body: object) => {
  const { saveNumber, set } = body as { saveNumber: number; set: VersionContent };
  sent.push(words(set));
  const next = trouble.shift();
  await new Promise((resolve) => setTimeout(resolve, 100));
  if (next === "request lost") fail();
  const content = JSON.stringify(set);
  if (saveNumber === server.saveNumber) server = { saveNumber: saveNumber + 1, content };
  else if (saveNumber + 1 !== server.saveNumber || content !== server.content) fail("save_conflict");
  if (next === "answer lost") fail();
  return { saveNumber: server.saveNumber };
};
const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value), removeItem: (key: string) => void store.delete(key) };

/** Opens the page with what the server has now. */
function visit(state: Version["state"] = "draft") {
  const saver = new Autosave({ id: "v1", number: 1, state, saveNumber: server.saveNumber, targetSeconds: 60, ...JSON.parse(server.content) }, { send, storage: () => storage });
  saver.open();
  return saver;
}
const onServer = () => words(JSON.parse(server.content));

beforeEach(() => {
  vi.useFakeTimers();
  server = { saveNumber: 0, content: JSON.stringify(text("start")) };
  [store, trouble, sent] = [new Map(), [], []];
});
afterEach(() => void vi.useRealTimers());

test("a change is saved after a second, and fast typing makes at most one save a second", async () => {
  const saver = visit();
  for (let i = 0; i < 30; i++) {
    saver.change(text(`word ${i}`));
    await vi.advanceTimersByTimeAsync(i < 10 ? 100 : 300);
  }
  await vi.advanceTimersByTimeAsync(3000);
  expect(onServer()).toBe("word 29");
  expect(sent.length).toBeLessThanOrEqual(3);
  expect(saver.read().status).toBe("saved");
  expect(store.size).toBe(0);
});

test("when an answer gets lost and the person types on, both texts arrive without a conflict", async () => {
  const saver = visit();
  trouble = ["answer lost"];
  saver.change(text("first"));
  await vi.advanceTimersByTimeAsync(1050);
  saver.change(text("first and more"));
  await vi.advanceTimersByTimeAsync(15_000);
  expect(sent).toEqual(["first", "first", "first and more"]);
  expect(onServer()).toBe("first and more");
  expect(saver.read()).toMatchObject({ status: "saved", problem: undefined });
});

test("the same works when the request itself got lost", async () => {
  const saver = visit();
  trouble = ["request lost"];
  saver.change(text("first"));
  await vi.advanceTimersByTimeAsync(1200);
  expect(saver.read().problem).toBeDefined();
  saver.change(text("second"));
  await vi.advanceTimersByTimeAsync(5000);
  expect(onServer()).toBe("second");
  expect(saver.read().status).toBe("saved");
});

test("a reload while a save is on its way keeps what was typed after it", async () => {
  for (const arrivedBeforeReload of [true, false]) {
    server = { saveNumber: 0, content: JSON.stringify(text("start")) };
    store.clear();
    const old = visit();
    old.change(text("first"));
    await vi.advanceTimersByTimeAsync(1050);
    old.change(text("first and more"));
    // The reload stops the old page, but its request goes on.
    const kept = store.get("explanimo-edits-v1")!;
    old.conflict("gone");
    if (arrivedBeforeReload) await vi.advanceTimersByTimeAsync(100);
    store.set("explanimo-edits-v1", kept);
    const saver = visit();
    expect(words(saver.read().content)).toBe("first and more");
    await vi.advanceTimersByTimeAsync(5000);
    expect(onServer()).toBe("first and more");
    expect(saver.read().status).toBe("saved");
    expect(saver.read().offered).toBeUndefined();
    expect(store.size).toBe(0);
  }
});

test("edits that lost against another tab are offered after a reload, not deleted", async () => {
  const saver = visit();
  saver.change(text("mine"));
  server = { saveNumber: 1, content: JSON.stringify(text("theirs")) };
  await vi.advanceTimersByTimeAsync(1200);
  expect(saver.read().status).toBe("conflict");

  const again = visit();
  expect(words(again.read().content)).toBe("theirs");
  expect(words(again.read().offered!)).toBe("mine");
  expect(store.size).toBe(1);
  again.useOffered();
  await vi.advanceTimersByTimeAsync(1200);
  expect(onServer()).toBe("mine");
  expect(store.size).toBe(0);
});

test("the person can also keep the saved text, and an approved version never changes", async () => {
  store.set("explanimo-edits-v1", JSON.stringify({ by: "old", saveNumber: 0, content: text("mine") }));
  const saver = visit("locked");
  expect(words(saver.read().offered!)).toBe("mine");
  saver.leave();
  await vi.advanceTimersByTimeAsync(2000);
  expect(store.size).toBe(1);
  saver.dropOffered();
  expect(store.size).toBe(0);
  expect(sent).toEqual([]);
});

test("leaving the page sends everything at once", async () => {
  const saver = visit();
  saver.change(text("first"));
  await vi.advanceTimersByTimeAsync(1050);
  saver.change(text("last"));
  saver.leave();
  await vi.advanceTimersByTimeAsync(250);
  expect(onServer()).toBe("last");
});
