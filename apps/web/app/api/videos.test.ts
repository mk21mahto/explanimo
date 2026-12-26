import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError as GoogleError } from "@google/genai";
import { askGemini, RefusedError } from "@explanimo/services/gemini";
import { closeDatabase, database } from "@explanimo/shared/database";
import { ideaMessages, listVideos } from "@explanimo/shared/videos";
import { POST as signUp } from "./auth/signup/route";
import { PATCH as change } from "./videos/[id]/route";
import { POST as chat } from "./videos/[id]/chat/route";
import { POST as create } from "./videos/route";

vi.mock("@explanimo/services/gemini", async (original) => ({ ...(await original<object>()), askGemini: vi.fn() }));
// Test files run at the same time, so this one has its own database. It is read at the first connection.
process.env.MONGODB_DATABASE += "_videos";

const app = "http://localhost:3000";
const gemini = vi.mocked(askGemini);
const ideas = (word: string) => [1, 2, 3].map((n) => ({ title: `${word} ${n}`, hook: `Hook ${n}`, mainPoint: `Point ${n}`, seconds: n * 30 }));
const answers = (value: object) => gemini.mockResolvedValueOnce({ value, text: "", model: "test", usage: { inputTokens: 0, outputTokens: 0 } });

function ask(path: string, method: string, token: string | undefined, body: object, origin = app) {
  const headers = new Headers({ host: "localhost:3000", origin, "x-forwarded-for": "10.0.0.1" });
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  return new NextRequest(app + path, { method, headers, body: JSON.stringify(body) });
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const tryCreate = (token: string | undefined, body: object) => create(ask("/api/videos", "POST", token, body), undefined);
const tryChat = (token: string | undefined, id: string, text: string) => chat(ask(`/api/videos/${id}/chat`, "POST", token, { text }), context(id));
const tryChange = (token: string | undefined, id: string, body: object) => change(ask(`/api/videos/${id}`, "PATCH", token, body), context(id));
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];

async function person(name: string) {
  const answer = await signUp(ask("/api/auth/signup", "POST", undefined, { name, email: `${name}@example.com`, password: "correct horse battery" }), undefined);
  return /explanimo_session=([^;]+)/.exec(answer.headers.get("set-cookie") ?? "")![1]!;
}
const topic = "How do GPS track us?";
const newVideo = async (token: string, text = topic) =>
  (await (await tryCreate(token, { requestId: crypto.randomUUID(), topic: text })).json()).video;

describe.skipIf(!process.env.MONGODB_URI?.trim())("ideas with a real database", () => {
  let ann: string;
  let bob: string;
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    gemini.mockReset();
    const { accounts, sessions, signInTries, videos, messages } = await database();
    await Promise.all([accounts, sessions, signInTries, videos, messages].map((collection) => collection.deleteMany({})));
    [ann, bob] = [await person("ann"), await person("bob")];
  });
  afterAll(async () => {
    const { db } = await database();
    if (!/^explanimo_test_.*_videos$/.test(db.databaseName)) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
  });

  test("a topic becomes a saved video with three ideas, and one can be chosen", async () => {
    const video = await newVideo(ann);
    expect(video).toMatchObject({ title: topic, status: "idea", targetSeconds: 60, voice: "af_heart", idea: { topic } });

    answers({ declined: false, reply: "Nice question.", ideas: ideas("Signals") });
    const answer = await tryChat(ann, video.id, topic);
    expect(answer.status).toBe(200);
    const { message } = await answer.json();
    expect(message).toMatchObject({ role: "assistant", text: "Nice question.", angles: ideas("Signals") });
    expect(gemini.mock.calls[0]![0].contents).toEqual([{ role: "user", parts: [{ text: topic }] }]);

    const [owner] = await (await database()).videos.find().toArray();
    const angle = message.angles[1];
    // The dashboard shows a video only once an idea was picked.
    expect(await listVideos(owner!.accountId, { chosen: true })).toHaveLength(0);
    const chosen = await tryChange(ann, video.id, { title: angle.title, targetSeconds: 90, idea: { angle } });
    expect((await chosen.json()).video).toMatchObject({ title: "Signals 2", targetSeconds: 90, idea: { topic, angle } });
    expect(await listVideos(owner!.accountId, { chosen: true })).toHaveLength(1);
  });

  test("a reply is sent with the earlier chat, and earlier videos are named", async () => {
    const old = await newVideo(ann, "Old topic");
    await tryChange(ann, old.id, { idea: { angle: ideas("Chosen before")[0] } });
    const video = await newVideo(ann);
    answers({ declined: false, reply: "", ideas: ideas("First") });
    await tryChat(ann, video.id, topic);
    answers({ declined: false, reply: "", ideas: ideas("Second") });
    await tryChat(ann, video.id, "Suggest others");
    const { contents, instructions } = gemini.mock.calls[1]![0];
    expect(contents.map(({ role }) => role)).toEqual(["user", "model", "user"]);
    expect(JSON.stringify(contents[1])).toContain("First 3");
    expect(instructions).toContain("Chosen before 1");
    const { videos } = await database();
    const record = await videos.findOne({ title: topic });
    expect((await ideaMessages(record!._id)).map(({ role }) => role)).toEqual(["user", "assistant", "user", "assistant"]);
  });

  test("3.5 Flash is asked first, and a model that just failed is left out of the next request", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const video = await newVideo(ann);
    gemini.mockImplementationOnce(async (options) => {
      options.onBusy?.("gemini-3.5-flash", "no answer in time", new Error("timeout"));
      return { value: { declined: false, reply: "", ideas: ideas("One") }, text: "", model: "gemini-3.8-flash", usage: { inputTokens: 0, outputTokens: 0 } } as never;
    });
    await tryChat(ann, video.id, topic);
    answers({ declined: false, reply: "", ideas: ideas("Two") });
    await tryChat(ann, video.id, "Suggest others");
    expect(gemini.mock.calls.map(([{ models }]) => models)).toEqual([["gemini-3.5-flash", "gemini-3.8-flash"], ["gemini-3.8-flash"]]);
  });

  test("the same request sent many times makes one video", async () => {
    const requestId = crypto.randomUUID();
    const made = await Promise.all(Array.from({ length: 10 }, () => tryCreate(ann, { requestId, topic })));
    const ids = await Promise.all(made.map(async (answer) => (await answer.json()).video.id));
    expect(new Set(ids).size).toBe(1);
  });

  test("somebody else's video looks as if it did not exist", async () => {
    const video = await newVideo(ann);
    expect(await code(await tryChat(bob, video.id, "Hello"))).toEqual([404, "not_found"]);
    expect(await code(await tryChange(bob, video.id, { title: "Mine" }))).toEqual([404, "not_found"]);
    expect(await code(await tryChat(ann, "planes", "Hello"))).toEqual([404, "not_found"]);
    expect(await code(await tryChat(undefined, video.id, "Hello"))).toEqual([401, "signed_out"]);
    expect(gemini).not.toHaveBeenCalled();
    const bobs = await (await database()).accounts.findOne({ email: "bob@example.com" });
    expect(await listVideos(bobs!._id)).toEqual([]);
  });

  test("a failed or declined answer says why and saves no message", async () => {
    const video = await newVideo(ann);
    gemini.mockRejectedValueOnce(new GoogleError({ status: 429, message: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }));
    const limited = await tryChat(ann, video.id, topic);
    expect(limited.status).toBe(429);
    const { error } = await limited.json();
    expect(error).toMatchObject({ code: "service_limit", service: "gemini", canRetry: true });
    expect(new Date(error.resetsAt).getTime()).toBeGreaterThan(Date.now());

    gemini.mockRejectedValueOnce(new Error("timeout"));
    expect(await code(await tryChat(ann, video.id, topic))).toEqual([502, "service_down"]);
    answers({ declined: false, reply: "", ideas: ideas("Two").slice(1) });
    expect(await code(await tryChat(ann, video.id, topic))).toEqual([502, "service_down"]);
    answers({ declined: true, reply: "", ideas: [] });
    expect(await code(await tryChat(ann, video.id, topic))).toEqual([422, "declined"]);
    expect(await (await database()).messages.countDocuments()).toBe(0);
  });

  test("after a refused topic, the next text is the new topic", async () => {
    const video = await newVideo(ann, "Bad topic");
    gemini.mockRejectedValueOnce(new RefusedError("SAFETY"));
    expect(await code(await tryChat(ann, video.id, "Bad topic"))).toEqual([422, "declined"]);
    answers({ declined: false, reply: "", ideas: ideas("GPS") });
    const answer = await tryChat(ann, video.id, topic);
    expect((await answer.json()).video).toMatchObject({ id: video.id, title: topic, idea: { topic } });
    expect(gemini.mock.calls[1]![0].contents).toEqual([{ role: "user", parts: [{ text: topic }] }]);

    // A reply is not a topic.
    answers({ declined: false, reply: "", ideas: ideas("Kids") });
    expect((await (await tryChat(ann, video.id, "Make it for kids")).json()).video.idea.topic).toBe(topic);
    expect(JSON.stringify(gemini.mock.calls[2]![0].contents[0])).toContain(topic);
  });

  test("a length that the person chose is remembered", async () => {
    const plain = await newVideo(ann);
    expect(plain).toMatchObject({ targetSeconds: 60, lengthChosen: false });
    const made = await tryCreate(ann, { requestId: crypto.randomUUID(), topic, targetSeconds: 90 });
    const { video } = await made.json();
    expect(video).toMatchObject({ targetSeconds: 90, lengthChosen: true });
    await tryChange(ann, video.id, { targetSeconds: 30, lengthChosen: true });
    answers({ declined: false, reply: "", ideas: ideas("Short") });
    expect((await (await tryChat(ann, video.id, topic)).json()).video).toMatchObject({ targetSeconds: 30, lengthChosen: true });
  });

  test("a long chat still sends the topic", async () => {
    const video = await newVideo(ann);
    answers({ declined: false, reply: "", ideas: ideas("First") });
    await tryChat(ann, video.id, topic);
    const { messages } = await database();
    const { videoId } = (await messages.findOne())!;
    await messages.insertMany(Array.from({ length: 30 }, (_, i) => (
      { videoId, place: "idea" as const, role: i % 2 ? "assistant" as const : "user" as const, text: `Message ${i}`, createdAt: new Date() })));
    answers({ declined: false, reply: "", ideas: ideas("Last") });
    await tryChat(ann, video.id, "Suggest others");
    const { contents } = gemini.mock.calls[1]![0];
    expect(contents[0]).toEqual({ role: "user", parts: [{ text: topic }] });
    expect(contents).toHaveLength(32);
  });

  test("empty, too long or unknown input is refused, and a later step cannot change its idea", async () => {
    for (const body of [{ topic: " " }, { topic: "a".repeat(10_001) }, { topic, status: "posted" }, { topic, targetSeconds: 45 }]) {
      expect(await code(await tryCreate(ann, { requestId: crypto.randomUUID(), ...body }))).toEqual([400, "invalid_request"]);
    }
    const video = await newVideo(ann);
    expect(await code(await tryChat(ann, video.id, ""))).toEqual([400, "invalid_request"]);
    expect(await code(await create(ask("/api/videos", "POST", ann, { requestId: crypto.randomUUID(), topic }, "https://evil.example"), undefined))).toEqual([403, "wrong_origin"]);
    await (await database()).videos.updateMany({}, { $set: { status: "storyboard" } });
    expect(await code(await tryChat(ann, video.id, topic))).toEqual([409, "wrong_status"]);
    expect(await code(await tryChange(ann, video.id, { title: "New" }))).toEqual([409, "wrong_status"]);
  });

  test("the database has the indexes from the design", async () => {
    const { videos, messages } = await database();
    expect(await videos.indexes()).toContainEqual(expect.objectContaining({ key: { accountId: 1, requestId: 1 }, unique: true }));
    expect(await videos.indexes()).toContainEqual(expect.objectContaining({ key: { accountId: 1, updatedAt: -1 } }));
    expect(await messages.indexes()).toContainEqual(expect.objectContaining({ key: { videoId: 1, _id: -1 } }));
  });
});
