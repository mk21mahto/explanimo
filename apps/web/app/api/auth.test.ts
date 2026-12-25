import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { resetPassword, setDisabled } from "@explanimo/shared/accounts";
import { allowEmail, listEmails, removeEmail } from "@explanimo/shared/allowed-emails";
import { closeDatabase, database } from "@explanimo/shared/database";
import { accountForToken } from "@explanimo/shared/sessions";
import { POST as login } from "./auth/login/route";
import { POST as logout } from "./auth/logout/route";
import { POST as signUp } from "./auth/signup/route";
import { GET as me, PATCH as changeMe } from "./me/route";

const app = "http://localhost:3000";
const ann = { name: "Ann", email: "ann@example.com", password: "correct horse battery" };
const bob = { name: "Bob", email: "bob@example.com", password: "another long password" };

type Options = { method?: string; token?: string; origin?: string | null; body?: string; address?: string };
function ask(path: string, { method = "GET", token, origin = app, body, address = "10.0.0.1" }: Options = {}) {
  const headers = new Headers({
    host: "localhost:3000", "x-forwarded-for": address, "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/140 Safari/537",
  });
  if (origin) headers.set("origin", origin);
  if (token) headers.set("cookie", `explanimo_session=${token}`);
  return new NextRequest(app + path, { method, headers, body });
}
const code = async (answer: Response) => [answer.status, (await answer.json()).error.code];
const tokenOf = (answer: Response) => /explanimo_session=([^;]+)/.exec(answer.headers.get("set-cookie") ?? "")?.[1];

const trySignUp = (person: object, options: Options = {}) =>
  signUp(ask("/api/auth/signup", { method: "POST", body: JSON.stringify(person), ...options }), undefined);
const tryLogin = ({ email, password }: { email: string; password: string }, options: Options = {}) =>
  login(ask("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }), ...options }), undefined);

/** Creates the account the first time, and logs in after that. */
async function signIn(person: typeof ann) {
  const made = await trySignUp(person);
  const answer = made.status === 201 ? made : await tryLogin(person);
  expect(answer.ok).toBe(true);
  return { answer, token: tokenOf(answer) };
}

describe.skipIf(!process.env.MONGODB_URI?.trim())("sign-in with a real database", () => {
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { accounts, sessions, signInTries, allowedEmails } = await database();
    await Promise.all([accounts.deleteMany({}), sessions.deleteMany({}), signInTries.deleteMany({}), allowedEmails.deleteMany({})]);
    await Promise.all([allowEmail("Ann@Example.com"), allowEmail(bob.email)]);
  });

  afterAll(async () => {
    const { db } = await database();
    if (!db.databaseName.startsWith("explanimo_test_")) throw new Error("Not a test database");
    await db.dropDatabase();
    await closeDatabase();
  });

  test("signing up creates the account and signs in, and nothing secret is saved or sent", async () => {
    const answer = await trySignUp({ ...ann, email: " ANN@example.com ", timeZone: "Asia/Tokyo" });
    expect(answer.status).toBe(201);
    expect(answer.headers.get("set-cookie")).toMatch(/explanimo_session=.*Max-Age=2592000.*HttpOnly.*SameSite=lax/i);
    const token = tokenOf(answer)!;
    const { account } = await (await me(ask("/api/me", { token }), undefined)).json();
    expect(account).toMatchObject({ email: ann.email, name: "Ann", timeZone: "Asia/Tokyo", defaults: { voice: "af_heart", targetSeconds: 60 } });
    expect(account).not.toHaveProperty("passwordHash");

    const { accounts, sessions } = await database();
    expect(await sessions.findOne()).toMatchObject({ device: "Chrome on Mac" });
    const saved = JSON.stringify([await accounts.find().toArray(), await sessions.find().toArray()]);
    expect(saved).not.toContain(ann.password);
    expect(saved).not.toContain(token);
  });

  test("an email gets one account, even when many sign-ups arrive at once", async () => {
    const answers = await Promise.all(Array.from({ length: 10 }, (_, i) => trySignUp(ann, { address: `10.0.1.${i}` })));
    expect(answers.map(({ status }) => status).sort()).toEqual([201, ...Array(9).fill(409)]);
    expect(await code(await trySignUp({ ...ann, password: "somebody else's try" }))).toEqual([409, "email_taken"]);
    expect((await tryLogin(ann)).status).toBe(200);
    expect(await (await database()).accounts.countDocuments()).toBe(1);
  });

  test("someone who is not on the list gets no account", async () => {
    expect(await code(await trySignUp({ ...ann, email: "eve@example.com" }))).toEqual([403, "not_allowed"]);
    const { accounts, sessions, signInTries } = await database();
    expect(await accounts.countDocuments() + await sessions.countDocuments()).toBe(0);
    expect(JSON.stringify(await signInTries.find().toArray())).not.toContain("eve");
  });

  test("sign-up needs a name, a real email and a long password", async () => {
    for (const [change, field] of [[{ name: " " }, "name"], [{ email: "ann" }, "email"], [{ password: "short" }, "password"], [{ admin: true }, "admin"]] as const) {
      const answer = await trySignUp({ ...ann, ...change });
      expect(answer.status).toBe(400);
      expect((await answer.json()).error).toMatchObject({ code: "invalid_request", field });
    }
  });

  test("a wrong password and an unknown email get the same answer", async () => {
    await signIn(ann);
    const wrong = await tryLogin({ ...ann, password: "wrong" });
    const unknown = await tryLogin({ ...ann, email: "nobody@example.com" });
    expect(tokenOf(wrong)).toBeUndefined();
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  test("after 5 wrong guesses even the right password waits, but another address does not", async () => {
    await signIn(ann);
    await (await database()).signInTries.deleteMany({});
    const guesses = await Promise.all(Array.from({ length: 8 }, () => tryLogin({ ...ann, password: "wrong" })));
    expect(guesses.map(({ status }) => status).sort()).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
    const blocked = await tryLogin(ann);
    const { error } = await blocked.json();
    expect([blocked.status, error.code]).toEqual([429, "too_many_tries"]);
    expect(new Date(error.resetsAt).getTime()).toBeGreaterThan(Date.now());
    expect((await tryLogin(ann, { address: "10.0.0.2" })).status).toBe(200);

    await (await database()).signInTries.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await tryLogin(ann)).status).toBe(200);
  });

  test("right passwords never use up the tries", async () => {
    await signIn(ann);
    for (let i = 0; i < 7; i++) expect((await tryLogin(ann)).status).toBe(200);
  });

  test("a password reset ends every session and the wait", async () => {
    const { token } = await signIn(ann);
    await Promise.all(Array.from({ length: 6 }, () => tryLogin({ ...ann, password: "wrong" })));
    expect(await resetPassword("ANN@example.com", "a brand new password")).toBe(true);
    expect(await accountForToken(token)).toBeUndefined();
    expect((await tryLogin(ann)).status).toBe(401);
    expect((await tryLogin({ ...ann, password: "a brand new password" })).status).toBe(200);
    expect(await resetPassword("nobody@example.com", "a brand new password")).toBe(false);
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
    expect(await setDisabled("ANN@example.com", true)).toBe(true);
    expect(await accountForToken(token)).toBeUndefined();
    expect(await code(await tryLogin(ann))).toEqual([403, "not_allowed"]);
    expect(await code(await tryLogin({ ...ann, password: "wrong" }))).toEqual([401, "wrong_password"]);
    expect(await accountForToken(other.token)).toMatchObject({ email: bob.email });
    await setDisabled(ann.email, false);
    expect(await accountForToken(token)).toBeUndefined();
    expect((await tryLogin(ann)).status).toBe(200);
  });

  test("a disabled mark alone blocks an open session", async () => {
    const { token } = await signIn(ann);
    await (await database()).accounts.updateOne({}, { $set: { disabledAt: new Date() } });
    expect(await accountForToken(token)).toBeUndefined();
  });

  test("allowing an email lets that person sign up at once, and removing it stops that", async () => {
    const eve = { ...ann, email: "eve@example.com" };
    expect((await trySignUp(eve)).status).toBe(403);
    await Promise.all([allowEmail(" EVE@example.com "), allowEmail(eve.email)]);
    expect(await removeEmail(eve.email)).toEqual({ removed: true, hasAccount: false });
    expect((await trySignUp(eve)).status).toBe(403);
    await allowEmail(eve.email);
    expect((await trySignUp(eve)).status).toBe(201);
    await expect(allowEmail("not an email")).rejects.toThrow();
  });

  test("removing an email does not lock out an account that exists", async () => {
    const { token } = await signIn(ann);
    expect(await removeEmail(ann.email)).toEqual({ removed: true, hasAccount: true });
    expect(await accountForToken(token)).toMatchObject({ email: ann.email });
    expect((await tryLogin(ann)).status).toBe(200);
    expect(await listEmails()).toEqual([[ann.email, "account"], [bob.email, "may sign up"]]);
  });

  test("changes from another site are refused and change nothing", async () => {
    const { token } = await signIn(ann);
    for (const origin of ["https://evil.example", "http://localhost:4000", "null", null]) {
      expect(await code(await logout(ask("/api/auth/logout", { method: "POST", token, origin }), undefined))).toEqual([403, "wrong_origin"]);
    }
    expect(await accountForToken(token)).toBeTruthy();
    expect(await code(await trySignUp(bob, { origin: "https://evil.example" }))).toEqual([403, "wrong_origin"]);
    expect(await code(await tryLogin(ann, { origin: "https://evil.example" }))).toEqual([403, "wrong_origin"]);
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
    const { accounts, sessions, signInTries } = await database();
    expect(await accounts.indexes()).toContainEqual(expect.objectContaining({ key: { email: 1 }, unique: true }));
    expect(await sessions.indexes()).toContainEqual(expect.objectContaining({ key: { tokenHash: 1 }, unique: true }));
    expect(await sessions.indexes()).toContainEqual(expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }));
    expect(await signInTries.indexes()).toContainEqual(expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }));
  });
});
