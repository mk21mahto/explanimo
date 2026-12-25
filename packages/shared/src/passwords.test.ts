import { expect, test } from "vitest";
import { checkPassword, hashPassword } from "./passwords.ts";

test("only the right password fits, and the hash never shows it", async () => {
  const saved = await hashPassword("four random words é");
  expect(saved).toMatch(/^scrypt\$65536\$8\$2\$/);
  expect(saved).not.toContain("random");
  expect(await checkPassword("four random words é", saved)).toBe(true);
  // The same letter, typed as an "e" and a separate accent.
  expect(await checkPassword("four random words e\u0301", saved)).toBe(true);
  expect(await checkPassword("four random words e", saved)).toBe(false);
});

test("the same password gets a different hash each time", async () => {
  expect(await hashPassword("four random words")).not.toBe(await hashPassword("four random words"));
});

test("a missing or damaged hash fits nothing", async () => {
  expect(await checkPassword("", undefined)).toBe(false);
  expect(await checkPassword("undefined", "undefined")).toBe(false);
});
