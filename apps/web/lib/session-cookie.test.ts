import { afterEach, expect, test, vi } from "vitest";
import { safePath, samplesAreOpen } from "./session-cookie";

afterEach(() => vi.unstubAllEnvs());

test("sign-in returns only to pages inside the app", () => {
  expect(safePath("/videos/a/review?show=change")).toBe("/videos/a/review?show=change");
  for (const bad of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "/api/auth/google", "/login?next=/"]) {
    expect(safePath(bad)).toBe("/");
  }
});

test("the samples open without sign-in only in development, before the Google key exists", () => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("NODE_ENV", "development");
  expect(samplesAreOpen()).toBe(true);
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  expect(samplesAreOpen()).toBe(false);
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("NODE_ENV", "production");
  expect(samplesAreOpen()).toBe(false);
});
