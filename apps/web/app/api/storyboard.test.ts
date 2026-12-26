import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError as GoogleError } from "@google/genai";
import { exampleScenes } from "@explanimo/services/drawing-examples";
import { askGemini, RefusedError } from "@explanimo/services/gemini";
import { closeDatabase, database } from "@explanimo/shared/database";
import { POST as signUp } from "./auth/signup/route";
import { startWorker } from "@/lib/worker";
import { POST as cancel } from "./jobs/[id]/cancel/route";
import { GET as readJob } from "./jobs/[id]/route";
import { POST as copy } from "./versions/[id]/copy/route";
import { POST as approve } from "./versions/[id]/create-video/route";
import { PATCH as save } from "./versions/[id]/route";
import { POST as write } from "./videos/[id]/storyboard/route";
import { POST as create } from "./videos/route";

// No test may send a real request: the free plan allows only a few a day.
vi.mock("@explanimo/services/gemini", async (original) => ({ ...(await original<object>()), askGemini: vi.fn(), geminiModels: ["only"] }));
vi.mock("server-only", () => ({}));
// No test may make a real video either.
vi.mock("@/lib/worker", () => ({ startWorker: vi.fn() }));
vi.mock("@/lib/sample-answer", () => ({ sampleStoryboard: async () => undefined }));
// The job goes on after the answer. The test decides when it runs.
const waiting = vi.hoisted((): (() => Promise<void>)[] => []);
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: (work: () => Promise<void>) => waiting.push(work) }));
const runJobs = async () => { for (const work of waiting.splice(0)) await work(); };
process.env.MONGODB_DATABASE += "_storyboard";

const app = "http://localhost:3000";
const gemini = vi.mocked(askGemini);
function ask(method: string, token: string | undefined, body?: object) {
  const headers = new Headers({ host: "localhost:3000", origin: app, "x-forwarded-for": "10.0.0.1" });
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  return new NextRequest(`${app}/api/test`, { method, headers, body: body && JSON.stringify(body) });
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];
async function person(name: string) {
  const answer = await signUp(ask("POST", undefined, { name, email: `${name}@example.com`, password: "correct horse battery" }), undefined);
  return /explanimo_session=([^;]+)/.exec(answer.headers.get("set-cookie") ?? "")![1]!;
}
const newVideo = async (token: string): Promise<string> =>
  (await (await create(ask("POST", token, { requestId: crypto.randomUUID(), topic: "How do habits work?", targetSeconds: 30 }), undefined)).json()).video.id;

const plan = {
  title: "Why habits stick",
  // Four scenes, as a video of 30 seconds needs. The checks of the drawings pass, so one request is enough.
  scenes: [0, 1, 2, 3].map((n) => ({ ...exampleScenes[n % 2]!, id: `scene${n}` })),
  claims: [{ scene: "scene1", text: "your brain stays busy", reason: "A fact worth checking." }],
};
const answers = () => gemini.mockResolvedValueOnce({ value: plan, text: "", model: "only", usage: { inputTokens: 0, outputTokens: 0 } });
const startWriting = (token: string | undefined, id: string) => write(ask("POST", token), context(id));

/** A video whose storyboard is written, and its first version. */
async function written(token: string) {
  const id = await newVideo(token);
  answers();
  await startWriting(token, id);
  await runJobs();
  const version = (await (await database()).versions.findOne({ videoId: new ObjectId(id) }))!;
  return { id, version, versionId: version._id.toHexString() };
}
const trySave = (token: string, id: string, saveNumber: number, set: object) => save(ask("PATCH", token, { saveNumber, set }), context(id));
const tryApprove = (token: string, id: string, saveNumber: number, more = {}) => approve(ask("POST", token, { saveNumber, ...more }), context(id));

describe.skipIf(!process.env.MONGODB_URI?.trim())("storyboards with a real database", () => {
  let ann: string;
  let bob: string;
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
    if (!/^explanimo_test_.*_storyboard$/.test(db.databaseName)) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
  });

  test("the job writes a storyboard, saves it and moves the video on", async () => {
    const id = await newVideo(ann);
    answers();
    const started = await startWriting(ann, id);
    expect(started.status).toBe(202);
    const { job } = await started.json();
    expect(job).toMatchObject({ kind: "write_storyboard", state: "running", error: null });
    await runJobs();
    expect((await (await readJob(ask("GET", ann), context(job.id))).json()).job.state).toBe("done");

    const { videos, versions } = await database();
    const version = await versions.findOne({ videoId: new ObjectId(id) });
    expect(version).toMatchObject({ number: 1, state: "draft", source: "storyboard", saveNumber: 0, targetSeconds: 30, claims: [{ sceneId: "scene1", state: "open" }] });
    expect(version!.scenes).toHaveLength(4);
    expect(version!.scenes[0]!.heading).toBe("Why habits stick");
    expect(await videos.findOne({ _id: new ObjectId(id) })).toMatchObject({ status: "storyboard", lastVersionNumber: 1, currentVersionId: version!._id });
    expect(gemini).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(gemini.mock.calls[0]![0].contents)).toContain("How do habits work?");
    expect(await code(await startWriting(ann, id))).toEqual([409, "wrong_status"]);
  });

  test("pressed many times at once, only one job starts", async () => {
    const id = await newVideo(ann);
    const all = await Promise.all(Array.from({ length: 10 }, () => startWriting(ann, id)));
    expect(all.map(({ status }) => status).sort()).toEqual([202, ...Array(9).fill(409)]);
    expect(waiting).toHaveLength(1);
  });

  test("a failed job says why, keeps the idea and can be started again", async () => {
    const id = await newVideo(ann);
    const failWith = async (error: Error) => {
      gemini.mockRejectedValueOnce(error);
      const { job } = await (await startWriting(ann, id)).json();
      await runJobs();
      return (await (await readJob(ask("GET", ann), context(job.id))).json()).job;
    };
    expect(await failWith(new RefusedError("SAFETY"))).toMatchObject({ state: "failed", error: { code: "declined", canRetry: false } });
    expect(await failWith(new Error("bad key"))).toMatchObject({ state: "failed", error: { code: "service_down", service: "gemini" } });
    gemini.mockImplementationOnce(async (options) => {
      options.onBusy?.("only", "status 429");
      throw new GoogleError({ status: 429, message: "GenerateRequestsPerDay" });
    });
    const { job } = await (await startWriting(ann, id)).json();
    await runJobs();
    const limited = (await (await readJob(ask("GET", ann), context(job.id))).json()).job;
    expect(limited.error).toMatchObject({ code: "service_limit" });
    expect(new Date(limited.error.resetsAt).getTime()).toBeGreaterThan(Date.now());
    answers();
    expect((await startWriting(ann, id)).status).toBe(202);
    await runJobs();
    expect(await (await database()).versions.countDocuments()).toBe(1);
  });

  test("a job that died with its server does not block the video, and cannot save later", async () => {
    const id = await newVideo(ann);
    const { job } = await (await startWriting(ann, id)).json();
    const dead = waiting.splice(0);
    const { jobs, versions } = await database();
    await jobs.updateOne({ _id: new ObjectId(job.id as string) }, { $set: { lastProgressAt: new Date(Date.now() - 5 * 60_000) } });
    expect((await (await readJob(ask("GET", ann), context(job.id))).json()).job).toMatchObject({ state: "failed", error: { code: "internal" } });
    expect((await startWriting(ann, id)).status).toBe(202);
    // The old job wakes up while the new one is waiting. It must not send a request.
    await dead[0]!();
    expect(gemini).not.toHaveBeenCalled();
    expect(await versions.countDocuments()).toBe(0);
    answers();
    await runJobs();
    expect(await versions.countDocuments()).toBe(1);
  });

  test("autosave never overwrites a newer save, and the same save twice is no conflict", async () => {
    const { version, versionId } = await written(ann);
    const scenes = version.scenes.slice(0, 2);
    const first = await trySave(ann, versionId, 0, { scenes });
    expect(await first.json()).toMatchObject({ saveNumber: 1, problems: [] });
    expect(await (await trySave(ann, versionId, 0, { scenes })).json()).toMatchObject({ saveNumber: 1 });
    expect(await code(await trySave(ann, versionId, 0, { scenes: scenes.slice(1) }))).toEqual([409, "save_conflict"]);
    const race = await Promise.all(version.claims.concat(version.claims, version.claims).map((claim, i) =>
      trySave(ann, versionId, 1, { claims: [{ ...claim, text: `Text ${i}` }] })));
    expect(race.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
  });

  test("wrong content is refused", async () => {
    const { version, versionId } = await written(ann);
    const [scene] = version.scenes;
    for (const set of [{ scenes: [] }, { scenes: [scene, scene] }, { scenes: [{ ...scene, evil: 1 }] }, { state: "locked" }, { scenes: [{ ...scene, narration: "a".repeat(1001) }] }]) {
      expect(await code(await trySave(ann, versionId, 0, set))).toEqual([400, "invalid_request"]);
    }
  });

  test("approving locks the storyboard, and a copy can be edited again", async () => {
    const { id, version, versionId } = await written(ann);
    expect(await code(await tryApprove(ann, versionId, 0))).toEqual([422, "claims_open"]);
    expect(await code(await tryApprove(ann, versionId, 5))).toEqual([409, "save_conflict"]);
    const long = { scenes: version.scenes.map((scene) => ({ ...scene, narration: "word ".repeat(100) })) };
    expect((await (await trySave(ann, versionId, 0, long)).json()).problems).toEqual([{ code: "too_long" }]);
    expect(await code(await tryApprove(ann, versionId, 1, { continueWithOpenClaims: true }))).toEqual([422, "too_long"]);
    await trySave(ann, versionId, 1, { scenes: version.scenes });

    expect(await code(await copy(ask("POST", ann), context(versionId)))).toEqual([409, "wrong_status"]);
    const both = await Promise.all([1, 2].map(() => tryApprove(ann, versionId, 2, { continueWithOpenClaims: true })));
    expect(both.map(({ status }) => status)).toEqual([202, 202]);
    const [job, again] = await Promise.all(both.map(async (answer) => (await answer.json()).job));
    expect(job.id).toBe(again.id);
    expect(startWorker).toHaveBeenCalledExactlyOnceWith(job.id);
    expect(await code(await copy(ask("POST", ann), context(versionId)))).toEqual([409, "job_running"]);
    expect((await cancel(ask("POST", ann), context(job.id))).status).toBe(200);
    expect(await code(await trySave(ann, versionId, 2, { claims: [] }))).toEqual([409, "version_locked"]);

    const copies = await Promise.all([1, 2].map(async () => (await (await copy(ask("POST", ann), context(versionId))).json()).version));
    expect(copies[0].id).toBe(copies[1].id);
    expect(copies[0]).toMatchObject({ number: 2, state: "draft", saveNumber: 0, scenes: version.scenes });
    const { videos, versions } = await database();
    expect(await versions.countDocuments()).toBe(2);
    expect((await versions.findOne({ number: 2 }))!.lockedAt).toBeUndefined();
    expect((await videos.findOne({ _id: new ObjectId(id) }))!.currentVersionId!.toHexString()).toBe(copies[0].id);
  });

  test("a job that ends between two requests sends no second one and does not touch the new job", async () => {
    const id = await newVideo(ann);
    const { job } = await (await startWriting(ann, id)).json();
    const { jobs, versions } = await database();
    gemini.mockImplementationOnce(async () => {
      await jobs.updateOne({ _id: new ObjectId(job.id as string) }, { $set: { lastProgressAt: new Date(Date.now() - 5 * 60_000) } });
      expect((await startWriting(ann, id)).status).toBe(202);
      // This plan has a problem, so the job would normally ask again.
      return { value: { ...plan, scenes: plan.scenes.slice(1) }, text: "", model: "only", usage: { inputTokens: 0, outputTokens: 0 } } as never;
    });
    await waiting.shift()!();
    expect(gemini).toHaveBeenCalledTimes(1);
    expect(await versions.countDocuments()).toBe(0);
    expect(await jobs.countDocuments({ active: true })).toBe(1);
    answers();
    await runJobs();
    expect(await versions.countDocuments()).toBe(1);
  });

  test("an old tab cannot approve, also when the storyboard is already approved", async () => {
    const { version, versionId } = await written(ann);
    await trySave(ann, versionId, 0, { scenes: version.scenes.slice(1) });
    expect((await tryApprove(ann, versionId, 1, { continueWithOpenClaims: true })).status).toBe(202);
    expect(await code(await tryApprove(ann, versionId, 0, { continueWithOpenClaims: true }))).toEqual([409, "save_conflict"]);
    expect((await tryApprove(ann, versionId, 1)).status).toBe(202);
  });

  test("somebody else's storyboard and job look as if they did not exist", async () => {
    const { id, versionId } = await written(ann);
    const job = (await (await database()).jobs.findOne())!._id.toHexString();
    const tries = [
      startWriting(bob, id), readJob(ask("GET", bob), context(job)), trySave(bob, versionId, 0, { claims: [] }),
      tryApprove(bob, versionId, 0), copy(ask("POST", bob), context(versionId)), readJob(ask("GET", bob), context("planes")),
    ];
    for (const answer of await Promise.all(tries)) expect(await code(answer)).toEqual([404, "not_found"]);
    expect(await code(await startWriting(undefined, id))).toEqual([401, "signed_out"]);
  });
});
