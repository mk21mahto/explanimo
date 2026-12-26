import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { ObjectId } from "mongodb";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { exampleScenes } from "@explanimo/services/drawing-examples";
import { closeDatabase, database, type VersionRecord } from "@explanimo/shared/database";
import { toContent } from "@explanimo/shared/version-rules";
import { takeSlot } from "@explanimo/shared/video-jobs";
import { startWorker } from "@/lib/worker";
import { BadVideo } from "../../../worker/src/render";
import { runVideoJob } from "../../../worker/src/make-video";
import { VoiceMissing } from "../../../worker/src/voice";
import { POST as signUp } from "./auth/signup/route";
import { POST as cancel } from "./jobs/[id]/cancel/route";
import { GET as readJob } from "./jobs/[id]/route";
import { POST as copy } from "./versions/[id]/copy/route";
import { POST as approve } from "./versions/[id]/create-video/route";
import { GET as readFile } from "./versions/[id]/files/[name]/route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/worker", () => ({ startWorker: vi.fn() }));
process.env.MONGODB_DATABASE += "_video";

const app = "http://localhost:3000";
function ask(method: string, token: string | undefined, body?: object, more: Record<string, string> = {}) {
  const headers = new Headers({ host: "localhost:3000", origin: app, "x-forwarded-for": "10.0.0.1", ...more });
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  return new NextRequest(`${app}/api/test`, { method, headers, body: body && JSON.stringify(body) });
}
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];
async function person(name: string) {
  const answer = await signUp(ask("POST", undefined, { name, email: `${name}@example.com`, password: "correct horse battery" }), undefined);
  return /explanimo_session=([^;]+)/.exec(answer.headers.get("set-cookie") ?? "")![1]!;
}

/** Stands in for the voice, the renderer and the checks, which are too slow for a test. */
const tools = (change: object = {}) => ({
  speakScenes: vi.fn(async ({ narrations, onScene }) => {
    for (const i of narrations.keys()) await onScene(i);
    return narrations.map((text: string) => ({ seconds: 4, wav: "", words: text.split(" ").map((word, i) => ({ text: word, start: i * 0.2, end: i * 0.2 + 0.2 })) }));
  }),
  makeVideoFile: vi.fn(async ({ temporary, onRendered }) => {
    onRendered(0.5);
    const video = path.join(temporary, "video.mp4");
    await writeFile(video, "a finished video");
    return { video, hasVoice: true };
  }),
  checkVideo: vi.fn(async ({ temporary }) => {
    const thumbnail = path.join(temporary, "thumbnail.jpg");
    await writeFile(thumbnail, "a picture");
    return { thumbnail, seconds: 8, bytes: 16 };
  }),
  ...change,
});

describe.skipIf(!process.env.MONGODB_URI?.trim())("making a video with a real database", () => {
  let ann: string, bob: string, folder: string;
  beforeAll(async () => {
    process.env.EXPLANIMO_DATA = folder = await mkdtemp(path.join(tmpdir(), "explanimo-test-"));
  });
  beforeEach(async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.mocked(startWorker).mockReset();
    const { accounts, sessions, signInTries, videos, versions, jobs } = await database();
    await Promise.all([accounts, sessions, signInTries, videos, versions, jobs].map((collection) => collection.deleteMany({})));
    [ann, bob] = [await person("ann"), await person("bob")];
  });
  afterAll(async () => {
    const { db } = await database();
    if (!/^explanimo_test_.*_video$/.test(db.databaseName)) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
    await rm(folder, { recursive: true });
  });

  /** A video of Ann with a storyboard. */
  async function drawn() {
    const { accounts, videos, versions } = await database();
    const account = (await accounts.findOne({ email: "ann@example.com" }))!;
    const now = new Date(), videoId = new ObjectId(), _id = new ObjectId();
    const content = toContent({ title: "Why habits stick", scenes: [0, 1].map((n) => ({ ...exampleScenes[n]!, id: `scene${n}` })) });
    const version: VersionRecord = {
      videoId, number: 1, source: "storyboard", state: "draft", saveNumber: 0, targetSeconds: 30, voice: "af_heart", ...content,
      estimatedSeconds: 20, createdAt: now, updatedAt: now,
    };
    await versions.insertOne({ _id, ...version });
    await videos.insertOne({
      _id: videoId, accountId: account._id, requestId: videoId.toHexString(), title: "Why habits stick", status: "storyboard", targetSeconds: 30,
      voice: "af_heart", idea: { topic: "Habits" }, currentVersionId: _id, lastVersionNumber: 1, createdAt: now, updatedAt: now,
    });
    return { videoId, versionId: _id.toHexString(), status: async () => (await videos.findOne({ _id: videoId }))!.status };
  }
  const start = async (versionId: string) => (await (await approve(ask("POST", ann, { saveNumber: 0 }), context(versionId))).json()).job;
  const jobNow = async (id: string) => (await (await readJob(ask("GET", ann), context(id))).json()).job;
  const file = (token: string, id: string, name: string, more = {}) => readFile(ask("GET", token, undefined, more), { params: Promise.resolve({ id, name }) });

  const download = (token: string | undefined, id: string) => readFile(
    new NextRequest(`${app}/api/versions/${id}/files/video.mp4?download=true`, { headers: ask("GET", token).headers }),
    { params: Promise.resolve({ id, name: "video.mp4" }) },
  );

  test("approving makes a video that only its owner can watch", async () => {
    const { versionId, status } = await drawn();
    const job = await start(versionId);
    expect(job).toMatchObject({ kind: "make_video", state: "queued", sceneProgress: [{ voice: "waiting" }, { voice: "waiting" }] });
    expect(await status()).toBe("creating");
    expect(await code(await file(ann, versionId, "video.mp4"))).toEqual([404, "not_found"]);

    const fake = tools();
    await runVideoJob(new ObjectId(job.id as string), fake);
    expect(await jobNow(job.id)).toMatchObject({ state: "done", error: null, sceneProgress: [{ voice: "done" }, { voice: "done" }] });
    expect(await status()).toBe("ready");
    const { versions, jobs } = await database();
    const { result } = (await versions.findOne({ _id: new ObjectId(versionId) }))!;
    expect(result).toMatchObject({ bytes: 16, sceneTimes: [{ sceneId: "scene0", start: 0 }, { sceneId: "scene1" }] });
    expect(result!.sceneTimes[1]!.start).toBe(result!.sceneTimes[0]!.end);
    expect(await jobs.countDocuments({ slot: { $exists: true } })).toBe(0);

    const whole = await file(ann, versionId, "video.mp4");
    expect([whole.status, whole.headers.get("content-type"), await whole.text()]).toEqual([200, "video/mp4", "a finished video"]);
    expect(whole.headers.get("content-disposition")).toBeNull();
    const saved = await download(ann, versionId);
    expect([saved.status, await saved.text()]).toEqual([200, "a finished video"]);
    expect(saved.headers.get("content-disposition")).toMatch(/^attachment; filename="Why habits stick \d{4}-\d\d-\d\d\.mp4"/);
    expect(await code(await download(bob, versionId))).toEqual([404, "not_found"]);
    expect((await download(undefined, versionId)).status).toBe(401);
    const part = await file(ann, versionId, "video.mp4", { range: "bytes=2-9" });
    expect([part.status, part.headers.get("content-range"), await part.text()]).toEqual([206, "bytes 2-9/16", "finished"]);
    expect((await file(ann, versionId, "video.mp4", { range: "bytes=16-" })).status).toBe(416);
    expect(await (await file(ann, versionId, "thumbnail.jpg")).text()).toBe("a picture");
    for (const [token, name] of [[bob, "video.mp4"], [bob, "thumbnail.jpg"], [ann, "../video.mp4"]] as const)
      expect(await code(await file(token, versionId, name))).toEqual([404, "not_found"]);
  });

  test("a storyboard that is edited again starts without the old video", async () => {
    const { versionId, status } = await drawn();
    await runVideoJob(new ObjectId((await start(versionId)).id as string), tools());
    const { version } = await (await copy(ask("POST", ann), context(versionId))).json();
    expect(await status()).toBe("storyboard");
    expect((await (await database()).versions.findOne({ _id: new ObjectId(version.id as string) }))!.result).toBeUndefined();
    expect((await file(ann, versionId, "video.mp4")).status).toBe(200);
  });

  test("a failed video says why and can be tried again", async () => {
    const { versionId, status } = await drawn();
    const first = await start(versionId);
    await runVideoJob(new ObjectId(first.id as string), tools({ speakScenes: async () => { throw new VoiceMissing(); } }));
    expect(await jobNow(first.id)).toMatchObject({ state: "failed", error: { code: "voice_missing", canRetry: true } });
    expect(await status()).toBe("needs_attention");

    // A bad file is made once more, and then the job gives up.
    const second = await start(versionId);
    expect(second.id).not.toBe(first.id);
    const bad = tools({ checkVideo: vi.fn(async () => { throw new BadVideo("silent"); }) });
    await runVideoJob(new ObjectId(second.id as string), bad);
    expect(bad.makeVideoFile).toHaveBeenCalledTimes(2);
    expect(await jobNow(second.id)).toMatchObject({ state: "failed", error: { code: "internal" } });

    const slow = tools({ speakScenes: async ({ narrations }: { narrations: string[] }) => narrations.map(() => ({ seconds: 60, wav: "", words: [] })) });
    const third = await start(versionId);
    await runVideoJob(new ObjectId(third.id as string), slow);
    expect(slow.makeVideoFile).not.toHaveBeenCalled();
    expect(await jobNow(third.id)).toMatchObject({ error: { code: "too_long" } });
  });

  test("a worker that cannot start leaves no job behind", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { versionId, status } = await drawn();
    vi.mocked(startWorker).mockImplementationOnce(() => { throw new Error("no Node.js"); });
    expect(await code(await approve(ask("POST", ann, { saveNumber: 0 }), context(versionId)))).toEqual([500, "internal"]);
    expect(await status()).toBe("needs_attention");
    expect((await start(versionId)).state).toBe("queued");
  });

  test("cancelling stops the work and keeps the approved storyboard", async () => {
    const { versionId, status } = await drawn();
    const job = await start(versionId);
    expect(await code(await cancel(ask("POST", bob, {}), context(job.id)))).toEqual([404, "not_found"]);
    const fake = tools({
      speakScenes: async ({ signal }: { signal: AbortSignal }) => {
        expect((await cancel(ask("POST", ann, {}), context(job.id))).status).toBe(200);
        // The worker may have noticed it already.
        if (!signal.aborted) await new Promise((resolve) => signal.addEventListener("abort", resolve));
        throw new Error("killed");
      },
    });
    await runVideoJob(new ObjectId(job.id as string), fake as never, 50);
    expect(fake.makeVideoFile).not.toHaveBeenCalled();
    expect((await jobNow(job.id)).state).toBe("cancelled");
    expect(await status()).toBe("storyboard");
    expect(await code(await cancel(ask("POST", ann, {}), context(job.id)))).toEqual([409, "wrong_status"]);
    expect((await start(versionId)).id).not.toBe(job.id);
  });

  test("only one video is made at a time, and a dead worker does not block the others", async () => {
    const made = await Promise.all([drawn(), drawn(), drawn()]);
    const ids = await Promise.all(made.map(async ({ versionId }) => new ObjectId((await start(versionId)).id as string)));
    const turns = await Promise.all(ids.map((id) => takeSlot(id)));
    expect(turns.toSorted()).toEqual(["busy", "busy", "taken"]);
    const { jobs } = await database();
    const dead = turns.indexOf("taken"), next = ids[(dead + 1) % 3]!;
    await jobs.updateOne({ _id: ids[dead]! }, { $set: { lastProgressAt: new Date(Date.now() - 5 * 60_000) } });
    expect(await takeSlot(next)).toBe("taken");
    expect(await made[dead]!.status()).toBe("needs_attention");
    expect(await takeSlot(ids[dead]!)).toBe("ended");
  });
});
