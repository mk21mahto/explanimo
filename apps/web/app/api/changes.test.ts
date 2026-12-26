import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError as GoogleError } from "@google/genai";
import { exampleScenes } from "@explanimo/services/drawing-examples";
import { askGemini } from "@explanimo/services/gemini";
import { closeDatabase, database } from "@explanimo/shared/database";
import { failJob, finishedBefore, latestJob } from "@explanimo/shared/storyboards";
import { toContent } from "@explanimo/shared/version-rules";
import { finishVideo } from "@explanimo/shared/video-jobs";
import { reviewChat } from "@/lib/review-chat";
import { startWorker } from "@/lib/worker";
import { POST as signUp } from "./auth/signup/route";
import { POST as cancel } from "./jobs/[id]/cancel/route";
import { POST as confirm } from "./messages/[id]/confirm/route";
import { POST as dismiss } from "./messages/[id]/dismiss/route";
import { POST as change } from "./versions/[id]/changes/route";
import { POST as copy } from "./versions/[id]/copy/route";
import { POST as undo } from "./videos/[id]/undo/route";

// No test may send a real request: the free plan allows only a few a day. No test may make a real video either.
vi.mock("@explanimo/services/gemini", async (original) => ({ ...(await original<object>()), askGemini: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/worker", () => ({ startWorker: vi.fn() }));
const waiting = vi.hoisted((): (() => Promise<void>)[] => []);
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (work: () => Promise<void>) => waiting.push(work) }));
const runJobs = async () => { for (const work of waiting.splice(0)) await work(); };
process.env.MONGODB_DATABASE += "_changes";

const app = "http://localhost:3000";
const gemini = vi.mocked(askGemini);
function ask(token: string | undefined, body: object = {}) {
  const headers = new Headers({ host: "localhost:3000", origin: app, "x-forwarded-for": "10.0.0.1" });
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  return new NextRequest(`${app}/api/test`, { method: "POST", headers, body: JSON.stringify(body) });
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];
async function person(name: string) {
  const answer = await signUp(ask(undefined, { name, email: `${name}@example.com`, password: "correct horse battery" }), undefined);
  return /explanimo_session=([^;]+)/.exec(answer.headers.get("set-cookie") ?? "")![1]!;
}
const file = { store: "mac" as const, name: "videos/none.mp4" };
const result = { videoFile: file, thumbnailFile: file, bytes: 1, seconds: 18, sceneTimes: [{ sceneId: "s1", start: 0, end: 9 }, { sceneId: "s2", start: 9, end: 18 }], renderedAt: new Date() };

describe.skipIf(!process.env.MONGODB_URI?.trim())("changes by chat with a real database", () => {
  let ann: string, bob: string;
  beforeEach(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    waiting.length = 0;
    gemini.mockReset();
    vi.mocked(startWorker).mockReset();
    const { accounts, sessions, signInTries, videos, messages, versions, jobs } = await database();
    await Promise.all([accounts, sessions, signInTries, videos, messages, versions, jobs].map((collection) => collection.deleteMany({})));
    [ann, bob] = [await person("ann"), await person("bob")];
  });
  afterAll(async () => {
    const { db } = await database();
    if (!/^explanimo_test_.*_changes$/.test(db.databaseName)) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
  });

  const content = toContent({ title: "Why habits stick", scenes: [0, 1].map((n) => ({ ...exampleScenes[n]!, id: `s${n + 1}` })) });
  const shorter = {
    kind: "change", reply: "", summary: "The ending is gone.", scenes: [], order: ["s1"], claims: [],
  };
  const answers = (value: object = shorter) => gemini.mockResolvedValueOnce({ value, text: "", model: "", usage: { inputTokens: 0, outputTokens: 0 } });

  /** A finished video of Ann. */
  async function finished() {
    const { accounts, videos, versions } = await database();
    const now = new Date(), videoId = new ObjectId(), first = new ObjectId();
    await versions.insertOne({
      _id: first, videoId, number: 1, source: "storyboard", state: "locked", saveNumber: 0, targetSeconds: 30, voice: "af_heart", ...content,
      estimatedSeconds: 20, lockedAt: now, result, createdAt: now, updatedAt: now,
    });
    await videos.insertOne({
      _id: videoId, accountId: (await accounts.findOne({ email: "ann@example.com" }))!._id, requestId: videoId.toHexString(), title: "Why habits stick", status: "ready",
      targetSeconds: 30, voice: "af_heart", idea: { topic: "Habits" }, currentVersionId: first, lastVersionNumber: 1, createdAt: now, updatedAt: now,
    });
    const video = async () => (await videos.findOne({ _id: videoId }))!;
    /** What the Review screen shows in the chat. */
    const shown = async () => reviewChat((await versions.findOne({ _id: (await video()).currentVersionId! }))!, await latestJob(videoId));
    return { id: videoId.toHexString(), first: first.toHexString(), video, shown };
  }
  const wish = (versionId: string, text = "Make the ending shorter") => change(ask(ann, { text }), context(versionId));
  async function suggested() {
    const made = await finished();
    answers();
    await wish(made.first);
    await runJobs();
    return { ...made, suggestion: (await made.shown()).suggestion! };
  }

  test("a wish becomes a suggestion, and only the yes makes a new version", async () => {
    const { first, video, shown } = await finished();
    answers();
    const started = await wish(first);
    expect(started.status).toBe(202);
    expect((await started.json()).job).toMatchObject({ kind: "apply_change", state: "running" });
    expect(await shown()).toMatchObject({ request: "Make the ending shorter", job: { state: "running" } });
    expect(await code(await wish(first))).toEqual([409, "job_running"]);
    await runJobs();

    const { suggestion } = await shown();
    expect(suggestion).toMatchObject({ summary: "The ending is gone.", changes: [{ id: "s2", kind: "removed", number: 2 }], same: 1, seconds: 9, tooLong: false, failed: null });
    expect(await video()).toMatchObject({ status: "ready", lastVersionNumber: 1, currentVersionId: new ObjectId(first) });
    expect(startWorker).not.toHaveBeenCalled();

    const both = await Promise.all([1, 2].map(() => confirm(ask(ann), context(suggestion!.id))));
    expect(both.map(({ status }) => status).sort()).toEqual([202, 409]);
    expect(startWorker).toHaveBeenCalledOnce();
    const { versions, jobs } = await database();
    const second = (await versions.findOne({ number: 2 }))!;
    expect(second).toMatchObject({ source: "change", state: "locked", summary: "The ending is gone.", basedOn: new ObjectId(first), scenes: [content.scenes[0]] });
    expect(await video()).toMatchObject({ status: "creating", currentVersionId: second._id });

    await finishVideo((await jobs.findOne({ kind: "make_video" }))!, result);
    expect(await video()).toMatchObject({ status: "ready", currentVersionId: second._id });
    expect(await shown()).toEqual({});
    expect((await versions.findOne({ number: 1 }))).toMatchObject({ scenes: content.scenes, result: { seconds: 18 } });
  });

  test("a failed request keeps the text and the video, and says why", async () => {
    const { first, video, shown } = await finished();
    gemini.mockImplementation(async (options) => {
      options.onBusy?.("", "status 429");
      throw new GoogleError({ status: 429, message: "GenerateRequestsPerDay" });
    });
    await wish(first);
    await runJobs();
    expect(gemini).toHaveBeenCalledTimes(2);
    expect(await shown()).toMatchObject({ request: "Make the ending shorter", job: { state: "failed", error: { code: "service_limit", resetsAt: expect.any(String) } } });
    expect(await video()).toMatchObject({ status: "ready", currentVersionId: new ObjectId(first) });
    gemini.mockReset();
    answers();
    expect((await wish(first)).status).toBe(202);
    await runJobs();
    expect((await shown()).suggestion).toBeDefined();
  });

  test("a question is shown, and the next request knows about it", async () => {
    const { first, shown } = await finished();
    answers({ ...shorter, kind: "question", reply: "Shorter or simpler?", order: [] });
    await wish(first, "Make it better");
    await runJobs();
    expect(await shown()).toMatchObject({ request: "Make it better", answer: "Shorter or simpler?" });
    answers();
    await wish(first, "Shorter");
    await runJobs();
    expect(JSON.stringify(gemini.mock.calls[1]![0].contents)).toContain("Shorter or simpler?");
    expect(await shown()).toMatchObject({ request: "Shorter", suggestion: { summary: "The ending is gone." } });
  });

  test("when the new version fails or is cancelled, the old video and the suggestion are back", async () => {
    const { first, video, shown, suggestion } = await suggested();
    const start = async () => (await (await confirm(ask(ann), context(suggestion.id))).json()).job.id as string;
    await failJob(new ObjectId(await start()), { code: "internal" });
    expect(await video()).toMatchObject({ status: "ready", currentVersionId: new ObjectId(first) });
    expect((await shown()).suggestion).toMatchObject({ id: suggestion.id, failed: { code: "internal" } });

    expect((await cancel(ask(ann), context(await start()))).status).toBe(200);
    expect(await video()).toMatchObject({ status: "ready", currentVersionId: new ObjectId(first), lastVersionNumber: 3 });
    expect((await shown()).suggestion).toMatchObject({ id: suggestion.id, failed: null });

    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(startWorker).mockImplementationOnce(() => { throw new Error("no Node.js"); });
    expect(await code(await confirm(ask(ann), context(suggestion.id)))).toEqual([500, "internal"]);
    expect((await video()).status).toBe("ready");
  });

  test("a no, a cancel and an edited storyboard end the suggestion", async () => {
    const { first, shown, suggestion } = await suggested();
    expect((await dismiss(ask(ann), context(suggestion.id))).status).toBe(200);
    expect(await shown()).toEqual({});
    expect(await code(await confirm(ask(ann), context(suggestion.id)))).toEqual([409, "wrong_status"]);

    const { job } = await (await wish(first)).json();
    expect((await cancel(ask(ann), context(job.id))).status).toBe(200);
    await runJobs();
    expect(gemini).toHaveBeenCalledTimes(1);
    expect(await shown()).toEqual({});

    await wish(first);
    expect((await copy(ask(ann), context(first))).status).toBe(201);
    await runJobs();
    expect(gemini).toHaveBeenCalledTimes(1);
    const { jobs, versions } = await database();
    expect(await jobs.countDocuments({ active: true })).toBe(0);
    expect((await versions.findOne({ number: 2 }))).toMatchObject({ source: "edit", state: "draft" });
    expect(await code(await wish(first))).toEqual([409, "wrong_status"]);
  });

  test("a version that is too long cannot be made", async () => {
    const { first, shown } = await finished();
    const long = { ...shorter, order: ["s1", "s2"], scenes: [{ ...content.scenes[1]!, narration: `${content.scenes[1]!.narration} ${"so ".repeat(260)}`.trim() }] };
    answers(long);
    answers(long);
    await wish(first);
    await runJobs();
    const { suggestion } = await shown();
    expect(suggestion!.tooLong).toBe(true);
    expect(await code(await confirm(ask(ann), context(suggestion!.id)))).toEqual([422, "too_long"]);
  });

  test("an earlier version can be shown again, but not while something is being made", async () => {
    const { id, first, video, suggestion } = await suggested();
    const back = (versionId: string, token = ann) => undo(ask(token, { versionId }), context(id));
    await confirm(ask(ann), context(suggestion.id));
    expect(await code(await back(first))).toEqual([409, "wrong_status"]);
    const { jobs, versions } = await database();
    await finishVideo((await jobs.findOne({ kind: "make_video" }))!, result);
    const second = (await versions.findOne({ number: 2 }))!._id.toHexString();
    expect((await back(first)).status).toBe(200);
    expect((await video()).currentVersionId!.toHexString()).toBe(first);
    expect((await back(second)).status).toBe(200);
    await wish(second);
    expect(await code(await back(first))).toEqual([409, "job_running"]);
    expect(await code(await back(new ObjectId().toHexString()))).toEqual([404, "not_found"]);
    expect(await code(await back("nonsense"))).toEqual([400, "invalid_request"]);
  });

  test("from the storyboard back to the finished video, and the edits are still there later", async () => {
    const { id, first, video, shown } = await finished();
    const { versions } = await database();
    const edit = async (from = first) => (await (await copy(ask(ann), context(from))).json()).version.id as string;
    const back = () => undo(ask(ann, { versionId: first }), context(id));
    const draft = await edit();
    await versions.updateOne({ _id: new ObjectId(draft) }, { $set: { scenes: [content.scenes[1]!] } });
    expect((await back()).status).toBe(200);
    expect(await video()).toMatchObject({ status: "ready", currentVersionId: new ObjectId(first) });
    answers();
    expect((await wish(first)).status).toBe(202);
    await runJobs();
    expect((await shown()).suggestion).toBeDefined();

    expect(await edit()).toBe(draft);
    expect(await video()).toMatchObject({ status: "storyboard", currentVersionId: new ObjectId(draft), lastVersionNumber: 2 });
    expect(await versions.findOne({ _id: new ObjectId(draft) })).toMatchObject({ scenes: [content.scenes[1]] });

    // Approved, cancelled and edited again: the newest one counts, and it still belongs to the same finished video.
    await versions.updateOne({ _id: new ObjectId(draft) }, { $set: { state: "locked" } });
    const next = await edit(draft);
    expect(next).not.toBe(draft);
    expect((await finishedBefore((await versions.findOne({ _id: new ObjectId(next) }))!))?._id.toHexString()).toBe(first);
    expect((await back()).status).toBe(200);
    expect(await edit()).toBe(next);
    expect(await versions.countDocuments()).toBe(3);
  });

  test("somebody else's video and suggestions look as if they did not exist", async () => {
    const { id, first, suggestion } = await suggested();
    const tries = [
      change(ask(bob, { text: "Mine" }), context(first)), confirm(ask(bob), context(suggestion.id)), dismiss(ask(bob), context(suggestion.id)),
      undo(ask(bob, { versionId: first }), context(id)),
    ];
    for (const answer of await Promise.all(tries)) expect(await code(answer)).toEqual([404, "not_found"]);
    expect(await code(await change(ask(undefined, { text: "Mine" }), context(first)))).toEqual([401, "signed_out"]);
    expect(await code(await wish(first, "  "))).toEqual([400, "invalid_request"]);
  });
});
