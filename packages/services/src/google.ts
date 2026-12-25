import { randomBytes } from "node:crypto";
import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";

/** The secrets of one sign-in attempt. They wait in a short-lived cookie until Google answers. */
export type SignInAttempt = { state: string; nonce: string; verifier: string };

const keys = () => ({ id: process.env.GOOGLE_CLIENT_ID?.trim(), secret: process.env.GOOGLE_CLIENT_SECRET?.trim() });

export function googleIsSetUp() {
  const { id, secret } = keys();
  return Boolean(id && secret);
}

function googleClient(redirectUri: string) {
  const { id, secret } = keys();
  if (!id || !secret) throw new Error("The Google sign-in keys are not filled in");
  return { clientId: id, client: new OAuth2Client({ clientId: id, clientSecret: secret, redirectUri }) };
}

/** Prepares one sign-in and gives the address of Google's page. */
export async function beginSignIn(redirectUri: string): Promise<{ url: string; attempt: SignInAttempt }> {
  const { client } = googleClient(redirectUri);
  const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
  const attempt = {
    state: randomBytes(32).toString("base64url"),
    nonce: randomBytes(32).toString("base64url"),
    verifier: codeVerifier,
  };
  const url = new URL(client.generateAuthUrl({
    scope: ["openid", "email", "profile"],
    state: attempt.state,
    prompt: "select_account",
    code_challenge: codeChallenge,
    code_challenge_method: CodeChallengeMethod.S256,
  }));
  url.searchParams.set("nonce", attempt.nonce);
  return { url: url.href, attempt };
}

/** Trades Google's one-time code for a checked identity. It throws if anything does not match. */
export async function confirmSignIn(code: string, attempt: SignInAttempt, redirectUri: string) {
  const { client, clientId } = googleClient(redirectUri);
  const { tokens } = await client.getToken({ code, codeVerifier: attempt.verifier });
  if (!tokens.id_token) throw new Error("Google sent no identity");
  // Checks the signature, the expiry, the sender, and that it was made for this app.
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
  const who = ticket.getPayload();
  if (!who || who.nonce !== attempt.nonce) throw new Error("The identity belongs to another sign-in");
  if (!who.email || who.email_verified !== true) throw new Error("Google has not confirmed this email address");
  return { googleId: who.sub, email: who.email.toLowerCase(), name: who.name?.trim() || who.email };
}
