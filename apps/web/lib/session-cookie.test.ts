import { expect, test } from "vitest";
import { safePath } from "./session-cookie";

test("sign-in returns only to pages inside the app", () => {
  expect(safePath("/videos/a/review?show=change")).toBe("/videos/a/review?show=change");
  for (const bad of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "/api/me", "/login?next=/"]) {
    expect(safePath(bad)).toBe("/");
  }
});
