import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { confirmSignIn } from "@explanimo/services/google";
import { accountForSignIn, setDisabled } from "@explanimo/shared/accounts";
import { closeDatabase, database } from "@explanimo/shared/database";
import { accountForToken } from "@explanimo/shared/sessions";
import { GET as begin } from "./auth/google/route";
import { GET as callback } from "./auth/google/callback/route";
import { POST as logout } from "./auth/logout/route";
import { GET as me, PATCH as changeMe } from "./me/route";

// Google itself is played by a stand-in. Its own checks are tested in packages/services.
vi.mock("@explanimo/services/google", async (original) => ({ ...(await original<object>()), confirmSignIn: vi.fn() }));

const app = "http://localhost:3000";
const ann = { googleId: "1", email: "ann@example.com", name: "Ann" };
const bob = { googleId: "2", email: "bob@example.com", name: "Bob" };

type Options = { method?: string; token?: string; origin?: string | null; body?: string; cookie?: string };
function ask(path: string, { method = "GET", token, origin = app, body, cookie }: Options = {}) {
  const headers = new Headers({ host: "localhost:3000", "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/140 Safari/537" });
  if (origin) headers.set("origin", origin);
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  if (cookie) headers.set("cookie", cookie);
  return new NextRequest(app + path, { method, headers, body });
}
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];

async function signIn(person: typeof ann, next = "/") {
  const start = await begin(ask(`/api/auth/google?timeZone=Asia/Tokyo&next=${encodeURIComponent(next)}`));
  const state = new URL(start.headers.get("location")!).searchParams.get("state");
  vi.mocked(confirmSignIn).mockResolvedValue(person);
  const answer = await callback(ask(`/api/auth/google/callback?code=c&state=${state}`, {
    cookie: `explanimo_sign_in=${encodeURIComponent(start.cookies.get("explanimo_sign_in")!.value)}`,
  }));
  return { answer, to: answer.headers.get("location"), token: answer.cookies.get("explanimo_session")?.value };
}

describe.skipIf(!process.env.MONGODB_URI?.trim())("sign-in with a real database", () => {
  beforeEach(async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "client");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("ALLOWED_EMAILS", "Ann@Example.com, bob@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { accounts, sessions } = await database();
    await Promise.all([accounts.deleteMany({}), sessions.deleteMany({})]);
  });

  afterAll(async () => {
    const { db } = await database();
    if (!db.databaseName.startsWith("explanimo_test_")) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
  });

  test("the first sign-in creates the account, and the next one reuses it", async () => {
    const { answer, to, token } = await signIn(ann, "/settings");
    expect(to).toBe(`${app}/settings`);
    expect(answer.headers.get("set-cookie")).toMatch(/explanimo_session=.*Max-Age=2592000.*HttpOnly.*SameSite=lax/i);
    const { account } = await (await me(ask("/api/me", { token }), undefined)).json();
    expect(account).toMatchObject({ email: ann.email, name: "Ann", timeZone: "Asia/Tokyo", defaults: { voice: "af_heart", targetSeconds: 60 } });
    expect(account).not.toHaveProperty("googleId");

    await signIn({ ...ann, name: "Ann B" });
    const { accounts, sessions } = await database();
    expect(await accounts.find().toArray()).toMatchObject([{ name: "Ann B" }]);
    expect(await sessions.findOne()).toMatchObject({ device: "Chrome on Mac" });
    expect(JSON.stringify(await sessions.find().toArray())).not.toContain(token);
  });

  test("50 first sign-ins at once create one account", async () => {
    await Promise.all(Array.from({ length: 50 }, () => accountForSignIn(ann)));
    expect(await (await database()).accounts.countDocuments()).toBe(1);
  });

  test("someone who is not on the list gets no account and no session", async () => {
    const { to, token } = await signIn({ googleId: "9", email: "eve@example.com", name: "Eve" });
    expect(to).toBe(`${app}/login?show=no-access`);
    expect(token).toBeUndefined();
    const { accounts, sessions } = await database();
    expect(await accounts.countDocuments() + await sessions.countDocuments()).toBe(0);
  });

  test("a cancelled, forged or failed sign-in returns to the sign-in page", async () => {
    const failed = `${app}/login?show=failed`;
    const cookie = `explanimo_sign_in=${encodeURIComponent(JSON.stringify({ state: "s", nonce: "n", verifier: "v", next: "/", timeZone: "UTC" }))}`;
    const go = async (query: string, cookie?: string) => (await callback(ask(`/api/auth/google/callback?${query}`, { cookie }))).headers.get("location");
    expect(await go("error=access_denied&state=s", cookie)).toContain(failed);
    expect(await go("code=c&state=other", cookie)).toContain(failed);
    expect(await go("code=c&state=s")).toContain(failed);
    vi.mocked(confirmSignIn).mockRejectedValue(new Error("no"));
    expect(await go("code=c&state=s", cookie)).toContain(failed);
  });

  test("signing out ends this device's session and no other", async () => {
    const first = await signIn(ann);
    const second = await signIn(ann);
    const answer = await logout(ask("/api/auth/logout", { method: "POST", token: first.token }), undefined);
    expect(answer.status).toBe(204);
    expect(answer.headers.get("set-cookie")).toMatch(/explanimo_session=;/);
    expect(await code(await me(ask("/api/me", { token: first.token }), undefined))).toEqual([401, "signed_out"]);
    expect((await me(ask("/api/me", { token: second.token }), undefined)).status).toBe(200);
  });

  test("an expired, made-up or missing session is refused", async () => {
    const { token } = await signIn(ann);
    await (await database()).sessions.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    for (const bad of [token, "made-up", undefined]) expect(await code(await me(ask("/api/me", { token: bad }), undefined))).toEqual([401, "signed_out"]);
  });

  test("a disabled account is signed out everywhere and cannot return until it is enabled", async () => {
    const { token } = await signIn(ann);
    const other = await signIn(bob);
    expect(await setDisabled("ANN@example.com", true)).toBe(1);
    expect(await accountForToken(token)).toBeUndefined();
    expect((await signIn(ann)).to).toBe(`${app}/login?show=no-access`);
    expect(await accountForToken(other.token)).toMatchObject({ email: bob.email });
    await setDisabled(ann.email, false);
    expect(await accountForToken(token)).toBeUndefined();
    expect((await signIn(ann)).token).toBeTruthy();
  });

  test("a disabled mark alone blocks an open session", async () => {
    const { token } = await signIn(ann);
    await (await database()).accounts.updateOne({}, { $set: { disabledAt: new Date() } });
    expect(await accountForToken(token)).toBeUndefined();
  });

  test("taking an email off the list blocks its open sessions", async () => {
    const { token } = await signIn(ann);
    vi.stubEnv("ALLOWED_EMAILS", "");
    expect(await code(await me(ask("/api/me", { token }), undefined))).toEqual([401, "signed_out"]);
  });

  test("changes from another site are refused and change nothing", async () => {
    const { token } = await signIn(ann);
    for (const origin of ["https://evil.example", "http://localhost:4000", "null", null]) {
      expect(await code(await logout(ask("/api/auth/logout", { method: "POST", token, origin }), undefined))).toEqual([403, "wrong_origin"]);
    }
    expect(await accountForToken(token)).toBeTruthy();
  });

  test("settings are checked, saved, and kept apart from other accounts", async () => {
    const { token } = await signIn(ann);
    const other = await signIn(bob);
    const patch = (body: string) => changeMe(ask("/api/me", { method: "PATCH", token, body }), undefined);
    const saved = await patch(JSON.stringify({ defaults: { targetSeconds: 90 }, pronunciations: [{ word: "GIF", say: "jif" }] }));
    expect((await saved.json()).account).toMatchObject({ defaults: { voice: "af_heart", targetSeconds: 90 }, pronunciations: [{ word: "GIF", say: "jif" }] });
    const { account } = await (await me(ask("/api/me", { token: other.token }), undefined)).json();
    expect(account).toMatchObject({ email: bob.email, defaults: { targetSeconds: 60 }, pronunciations: [] });

    for (const [body, field] of [
      ['{"email":"x@example.com"}', "email"], ['{"defaults":{"targetSeconds":45}}', "defaults.targetSeconds"],
      ['{"timeZone":"Moon/Base"}', "timeZone"], ["not json", undefined],
    ] as const) {
      const answer = await patch(body);
      expect(answer.status).toBe(400);
      expect((await answer.json()).error).toMatchObject({ code: "invalid_request", canRetry: false, ...(field && { field }) });
    }
  });

  test("the database has the indexes from the design", async () => {
    const { accounts, sessions } = await database();
    expect(await accounts.indexes()).toContainEqual(expect.objectContaining({ key: { googleId: 1 }, unique: true }));
    expect(await sessions.indexes()).toContainEqual(expect.objectContaining({ key: { tokenHash: 1 }, unique: true }));
    expect(await sessions.indexes()).toContainEqual(expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }));
  });
});
