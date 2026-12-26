// Makes test videos without sound, to see whether AI drawings are good enough.
//   npm run drawing-test -- write <name> "<topic>"   Gemini plans the drawings and saves them as a file
//                                                    One command sends at most 5 requests, failed ones too.
//                                                    That can be all the requests a feature may use (see CLAUDE.md)
//                                                    Add --replace at the end to write over a saved file
//   npm run drawing-test -- pictures <name>          makes one picture for each scene
//   npm run drawing-test -- render <name>            makes the pictures and the video
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { estimateTiming, FPS } from "../packages/motion/src/timing.ts";
import { storyboardHints, storyboardProblems, tidyScene } from "../packages/shared/src/drawing.ts";
import { writeDrawings, type DrawingResult } from "../packages/services/src/write-drawings.ts";

const SCENES = 5;
const replace = process.argv.includes("--replace");
const [command, name, topic] = process.argv.slice(2).filter((word) => word !== "--replace");
if (!name || !/^[\w-]+$/.test(name) || !["write", "pictures", "render"].includes(command ?? "") || (command === "write" && !topic)) {
  console.error('Use: write <name> "<topic>", pictures <name>, or render <name>');
  process.exit(1);
}
const folder = path.join(import.meta.dirname, "..", "out", "drawing-test", name);
const file = path.join(folder, "storyboard.json");
mkdirSync(folder, { recursive: true });

if (command === "write") {
  if (existsSync(file) && !replace) {
    console.error(`${name} is already saved. Use another name, or add --replace to write over it.`);
    process.exit(1);
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is missing in .env.local");
  const models = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : undefined;
  const result = await writeDrawings({ apiKey, topic: topic!, scenes: SCENES, models, log: (text) => console.log(`${name}: ${text}`) });
  writeFileSync(file, JSON.stringify(result, null, 2));
  console.log(`${name}: ${result.passed ? "passed the checks" : "did NOT pass the checks"}, written by ${result.model}, ${result.requests} requests used`);
} else {
  const saved = (JSON.parse(readFileSync(file, "utf8")) as DrawingResult).storyboard;
  const storyboard = { ...saved, scenes: saved.scenes.map(tidyScene) };
  for (const problem of storyboardProblems(storyboard, storyboard.scenes.length)) console.log(`${name}: ${problem}`);
  for (const hint of storyboardHints(storyboard)) console.log(`${name}: worth a look: ${hint}`);
  const inputProps = { storyboard };
  // Uses the Chrome that is already on the Mac, so nothing extra is downloaded.
  const browser = {
    browserExecutable: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    chromeMode: "chrome-for-testing",
  } as const;
  const serveUrl = await bundle({ entryPoint: path.join(import.meta.dirname, "..", "packages", "motion", "src", "index.tsx") });
  const composition = await selectComposition({ serveUrl, id: "Story", inputProps, ...browser });
  await Promise.all(
    estimateTiming(storyboard).map((scene, i) => {
      const frame = Math.min(composition.durationInFrames - 1, Math.floor(scene.end * FPS) - 3);
      return renderStill({ composition, serveUrl, inputProps, frame, output: path.join(folder, `scene-${i + 1}.png`), ...browser });
    }),
  );
  if (command === "render") await renderMedia({
    composition, serveUrl, inputProps, codec: "h264", pixelFormat: "yuv420p", colorSpace: "bt709", muted: true,
    outputLocation: path.join(folder, `${name}.mp4`), ...browser,
  });
  console.log(`${name}: ${composition.durationInFrames / FPS} seconds, saved in ${path.relative(process.cwd(), folder)}`);
}
// The bundler sometimes leaves a helper running, which would keep this command open.
process.exit(0);
