import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// One of OWASP's recommended strengths for scrypt. Each hash uses about 64 MB of memory for a moment.
const strength = { N: 2 ** 16, r: 8, p: 2 };
const length = 32;

function derive(password: string, salt: Buffer, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) => {
    // The same letters can be typed in different ways on different devices, so they are made equal first.
    scrypt(password.normalize("NFKC"), salt, length, { ...options, maxmem: 256 * 1024 * 1024 }, (error, key) =>
      (error ? reject(error) : resolve(key)));
  });
}

/** The strength is saved with the hash, so it can be raised later without breaking old passwords. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, strength);
  return ["scrypt", strength.N, strength.r, strength.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** Without a saved hash it does the same work and answers no. */
export async function checkPassword(password: string, saved: string | undefined) {
  const [, N, r, p, salt, key] = saved?.split("$") ?? [];
  if (!salt || !key) {
    await derive(password, randomBytes(16), strength);
    return false;
  }
  const found = await derive(password, Buffer.from(salt, "base64url"), { N: Number(N), r: Number(r), p: Number(p) });
  const expected = Buffer.from(key, "base64url");
  return found.length === expected.length && timingSafeEqual(found, expected);
}
