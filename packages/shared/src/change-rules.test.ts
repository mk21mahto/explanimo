import { expect, test } from "vitest";
import { exampleScenes } from "../../services/src/drawing-examples.ts";
import { applyChange, compareScenes, lengthAfter, type ChangeAnswer } from "./change-rules.ts";
import { toContent, type VersionContent } from "./version-rules.ts";

const plan = [0, 1, 0].map((n, i) => ({ ...exampleScenes[n]!, id: `s${i + 1}` }));
const before = toContent({ title: "Why habits stick for a long time", scenes: plan, claims: [{ scene: "s1", text: "Every coin", reason: "Check" }, { scene: "s2", text: "a claim", reason: "Check" }] });
const [one, two, three] = before.scenes as [VersionContent["scenes"][0], VersionContent["scenes"][0], VersionContent["scenes"][0]];
const answer = (change: Partial<ChangeAnswer>): ChangeAnswer => ({ kind: "change", reply: "", summary: "", scenes: [], order: ["s1", "s2", "s3"], claims: [], ...change });
const shorter = { ...three, narration: "Every coin looks tiny. But the jar fills, and one day it pays for the trip.", moves: three.moves.map((move) => ({ ...move, when: move.when === "looks tiny" ? "looks tiny" : move.when })) };

test("only the named scene changes, and the others stay the very same", () => {
  const { content, problems } = applyChange(before, answer({ scenes: [shorter] }));
  expect(problems).toEqual([]);
  expect(content!.scenes.slice(0, 2)).toEqual([one, two]);
  expect(content!.claims).toEqual(before.claims);
  expect(compareScenes(before.scenes, content!.scenes)).toEqual({ changes: [{ id: "s3", number: 3, heading: three.heading, kind: "changed", words: true, drawing: false }], moved: false });
});

test("a scene that comes back unchanged is no change, also with empty fields written out", () => {
  const echoed = { ...two, parts: two.parts.map((part) => ({ standing: false, overlaps: [], ...part })) };
  expect(applyChange(before, answer({ scenes: [echoed] }))).toEqual({ problems: ["Nothing is different from the video as it is now."] });
  expect(applyChange(before, answer({ scenes: [echoed, shorter] })).content!.scenes[1]).toEqual(two);
});

test("scenes can be removed, added and moved, and the title stays on the first one", () => {
  const { content } = applyChange(before, answer({ scenes: [{ ...two, id: "new" }], order: ["s2", "s1", "new"] }));
  expect(content!.scenes.map(({ id }) => id)).toEqual(["s2", "s1", "new"]);
  expect(content!.scenes[0]!.heading).toBe(one.heading);
  const { changes, moved } = compareScenes(before.scenes, content!.scenes);
  expect(changes.map(({ id, kind }) => [id, kind])).toEqual([["s2", "changed"], ["new", "new"], ["s3", "removed"]]);
  expect(moved).toBe(true);
  expect(compareScenes(before.scenes, [one, three]).moved).toBe(false);
});

test("an answer that does not fit together is refused with the reason", () => {
  const refused = (change: Partial<ChangeAnswer>) => {
    const { content, problems } = applyChange(before, answer(change));
    expect(content).toBeUndefined();
    return problems.join(" ");
  };
  expect(refused({ order: ["s1", "ghost"] })).toContain('"ghost", which does not exist');
  expect(refused({ order: ["s1", "s1"] })).toContain("names a scene twice");
  expect(refused({ scenes: [shorter], order: ["s1", "s2"] })).toContain('"s3" is missing');
  expect(refused({ scenes: [shorter, shorter] })).toContain("Two scenes have the id");
  expect(refused({ scenes: [{ ...three, narration: "a".repeat(1001) }] })).toContain("cannot be read");
});

test("flaws of the new drawing are named, but not those that were there before", () => {
  const lost = { ...three, narration: "Completely other words are spoken here now." };
  expect(applyChange(before, answer({ scenes: [lost] })).problems.join(" ")).toContain("is not in the narration");
  const flawed = { ...before, scenes: [one, two, lost] };
  expect(applyChange(flawed, answer({ scenes: [{ ...lost, heading: "Another heading" }] })).problems).toEqual([]);
});

test("claims leave with their words, and new ones have to be checked again", () => {
  const checked = { ...before, claims: before.claims.map((claim) => ({ ...claim, state: "checked" as const })) };
  const words = { ...two, narration: two.narration.replace(/\.$/, " for 21 days.") };
  const { content } = applyChange(checked, answer({ scenes: [words], claims: [{ scene: "s2", text: "21 days", reason: "A number" }, { scene: "s1", text: "Not touched", reason: "" }] }));
  expect(content!.claims.map(({ sceneId, text, state }) => [sceneId, text, state])).toEqual([["s1", "Every coin", "checked"], ["s2", "21 days", "open"]]);
  expect(new Set(content!.claims.map(({ id }) => id)).size).toBe(2);
});

test("the new length uses the real length of every scene whose words stay", () => {
  const times = [{ sceneId: "s1", start: 0, end: 10 }, { sceneId: "s2", start: 10, end: 20 }, { sceneId: "s3", start: 20, end: 30 }];
  expect(lengthAfter(before.scenes, times, before.scenes)).toBe(30);
  expect(lengthAfter(before.scenes, times, [one, two])).toBe(20);
  const less = lengthAfter(before.scenes, times, [one, two, shorter]);
  expect(less).toBeGreaterThan(22);
  expect(less).toBeLessThan(30);
});
