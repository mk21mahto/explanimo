import { createSign, generateKeyPairSync } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { beforeEach, expect, test, vi } from "vitest";
import { beginSignIn, confirmSignIn } from "./google.ts";

const real = generateKeyPairSync("rsa", { modulusLength: 2048 });
const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 });
const attempt = { state: "s", nonce: "the-nonce", verifier: "v" };
const back = "http://localhost:3000/api/auth/google/callback";

/** Plays Google: hands out this identity, signed with this key. */
function googleSays(change: object = {}, key = real.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "RS256", kid: "k" })}.${encode({
    iss: "https://accounts.google.com", aud: "client", sub: "1", email: "Person@Example.com", email_verified: true,
    name: "Person", nonce: "the-nonce", iat: now, exp: now + 3600, ...change,
  })}`;
  const token = `${body}.${createSign("RSA-SHA256").update(body).sign(key, "base64url")}`;
  vi.spyOn(OAuth2Client.prototype, "getToken").mockImplementation(async () => ({ tokens: { id_token: token }, res: null }));
}

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.spyOn(OAuth2Client.prototype, "getFederatedSignonCertsAsync").mockResolvedValue({
    certs: { k: real.publicKey.export({ type: "spki", format: "pem" }).toString() }, format: "PEM" as never,
  });
});

test("Google's page is asked only for name and email, with one-time codes", async () => {
  const { url, attempt } = await beginSignIn(back);
  const query = new URL(url).searchParams;
  expect(query.get("scope")).toBe("openid email profile");
  expect(query.get("redirect_uri")).toBe(back);
  expect(query.get("state")).toBe(attempt.state);
  expect(query.get("nonce")).toBe(attempt.nonce);
  expect(query.get("code_challenge_method")).toBe("S256");
  expect(url).not.toContain(attempt.verifier);
  expect((await beginSignIn(back)).attempt.state).not.toBe(attempt.state);
});

test("a good identity is accepted", async () => {
  googleSays();
  expect(await confirmSignIn("code", attempt, back)).toEqual({ googleId: "1", email: "person@example.com", name: "Person" });
});

test.each([
  ["another sign-in", { nonce: "other" }],
  ["another app", { aud: "other" }],
  ["another sender", { iss: "https://evil.example" }],
  ["an expired identity", { iat: 1, exp: 2 }],
  ["an unconfirmed email", { email_verified: false }],
])("%s is refused", async (_name, change) => {
  googleSays(change);
  await expect(confirmSignIn("code", attempt, back)).rejects.toThrow();
});

test("a forged signature is refused", async () => {
  googleSays({}, stranger.privateKey);
  await expect(confirmSignIn("code", attempt, back)).rejects.toThrow("Invalid token signature");
});
