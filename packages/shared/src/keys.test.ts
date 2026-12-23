import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { keys, keyStatus } from "./keys.ts";

test("the example file lists exactly the keys the app needs, all empty", () => {
  const example = readFileSync(new URL("../../../.env.local.example", import.meta.url), "utf8");
  const lines = example.split("\n").filter((line) => line && !line.startsWith("#"));
  expect(lines).toEqual(keys.map(({ name }) => `${name}=`));
});

test("a blank key counts as missing, and values are never returned", () => {
  const status = keyStatus({ GEMINI_API_KEY: "secret-value", MONGODB_URI: "  " });
  expect(status.find((key) => key.name === "GEMINI_API_KEY")?.filled).toBe(true);
  expect(status.find((key) => key.name === "MONGODB_URI")?.filled).toBe(false);
  expect(JSON.stringify(status)).not.toContain("secret-value");
});
