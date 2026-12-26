import { expect, test } from "vitest";
import { findCue, type DrawingScene, type Storyboard } from "./drawing.ts";
import { describeMoves, estimatedSeconds, openClaims, toContent, versionScene, withNarration } from "./version-rules.ts";

const scene: DrawingScene = {
  id: "habit", heading: "Small drops add up", background: "warm", ground: "floor",
  narration: "Every coin you save looks tiny. But week after week the jar fills up.",
  parts: [
    { id: "jar", type: "jar", at: [6, 6], color: "yellow" },
    { id: "coin", type: "icon", at: [3, 3], color: "orange", icon: "coins" },
    { id: "word", type: "label", at: [3, 1], color: "navy", text: "One coin" },
  ],
  moves: [
    { part: "coin", do: "move", to: [6, 3], when: "Every coin" },
    { part: "word", do: "highlight", when: "looks tiny" },
    { part: "jar", do: "fill", when: "the jar fills" },
  ],
};
const cues = ({ narration, moves }: Pick<DrawingScene, "narration" | "moves">) => moves.map(({ when }) => findCue(narration, when));
const storyboard = (change: Partial<Storyboard> = {}): Storyboard => ({ title: "A title", scenes: [scene, { ...scene, id: "second" }], ...change });

test("movements keep their words when other words change", () => {
  const next = withNarration(scene, "Every single coin you save looks tiny. But one day the jar fills up.");
  expect(next.moves.map(({ when }) => when)).toEqual(["every", "looks tiny", "the jar fills"]);
  expect(cues(next)).toEqual([0, 5, 10]);
});

test("a movement whose words are gone starts at the words in their place", () => {
  const next = withNarration(scene, "Every coin you save looks tiny. But week after week the pot gets full.");
  expect(cues(next)).toEqual([0, 4, 10]);
  // Every step of typing starts from the scene as it was, so nothing gets lost on the way back.
  expect(withNarration(scene, scene.narration).moves).toEqual(scene.moves);
});

test("a cue names its place even when the same words come earlier", () => {
  const next = withNarration(scene, "The jar fills slowly. Every coin you save looks tiny. But week after week the jar fills up.");
  expect(cues(next)).toEqual([4, 8, 14]);
});

test("movements return after all words were deleted", () => {
  const empty = withNarration(scene, "");
  expect(empty.moves).toEqual(scene.moves);
  expect(cues(withNarration(empty, "Brand new words for this one"))).toEqual([0, 2, 4]);
  expect(cues(withNarration(scene, "Short"))).toEqual([0, 0, 0]);
});

test("the length comes from the words, and a silent scene stays for 3 seconds", () => {
  expect(estimatedSeconds([{ narration: "word ".repeat(150) }])).toBe(60);
  expect(estimatedSeconds([{ narration: "" }, { narration: "Hi." }])).toBe(6);
});

test("what Gemini wrote becomes scenes and claims that can be saved", () => {
  const content = toContent(storyboard({
    scenes: [scene, scene, { ...scene, id: "long", narration: "a".repeat(5000) }],
    claims: [{ scene: "habit", text: "A coin", reason: "A number" }, { scene: "gone", text: "", reason: "" }],
  }));
  expect(content.scenes.map(({ id, heading }) => [id, heading])).toEqual([["habit", "A title"], ["scene-2", "Small drops add up"]]);
  for (const saved of content.scenes) expect(versionScene.safeParse(saved).success).toBe(true);
  expect(content.claims).toEqual([{ id: "c1", sceneId: "habit", text: "A coin", reason: "A number", state: "open" }]);
  expect(openClaims(content)).toHaveLength(1);
  expect(openClaims({ ...content, scenes: content.scenes.slice(1) })).toHaveLength(0);
});

test("movements are described in the order in which they happen", () => {
  expect(describeMoves({ ...scene, moves: scene.moves.toReversed() })).toBe("Coins picture moves, “One coin” pulses, jar fills");
});
