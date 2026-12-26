import { expect, test } from "vitest";
import { saveAs, videoFileName } from "./file-name";

const made = new Date("2026-12-26T23:30:00Z");

test("a download is named after the title and the day", () => {
  const name = (title: string) => videoFileName(title, made, "UTC");
  expect(name("Why is the sky blue?")).toBe("Why is the sky blue 2026-12-26.mp4");
  expect(name('../AC/DC: "loud"\n<b>')).toBe("AC DC loud b 2026-12-26.mp4");
  expect(name("Köln के बारे में 🎬")).toBe("Köln के बारे में 🎬 2026-12-26.mp4");
  expect(name("Family 👨‍👩‍👧 \ud83d end")).toBe("Family 👨‍👩‍👧 end 2026-12-26.mp4");
  expect(name("a".repeat(200))).toBe(`${"a".repeat(60)} 2026-12-26.mp4`);
  for (const empty of ["", "???", " . "]) expect(name(empty)).toBe("Video 2026-12-26.mp4");
  expect(videoFileName("Late", made, "Asia/Kolkata")).toBe("Late 2026-12-27.mp4");
});

test("the name fits into a header", () => {
  expect(saveAs("It's 50% (é).mp4")).toBe(`attachment; filename="It's 50_ (_).mp4"; filename*=UTF-8''It%27s%2050%25%20%28%C3%A9%29.mp4`);
});
