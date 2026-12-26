import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { claimSchema, findCue, sceneProblems, sceneSchema, tidyScene, type DrawingScene } from "./drawing.ts";
import { maxHeading, maxScenes, maxSeconds, sceneSeconds, versionScene, type Claim, type SceneTime, type VersionContent, type VersionScene } from "./version-rules.ts";

/** What Gemini answers when the person asks for a change to a finished video. */
export const changeAnswer = z.object({
  kind: z.enum(["change", "question", "unavailable"]),
  reply: z.string(),
  summary: z.string(),
  scenes: z.array(sceneSchema).describe("Only the scenes that are different or new, each one complete"),
  order: z.array(z.string()).describe("The ids of all scenes of the new video, in their order"),
  claims: z.array(claimSchema),
});
export type ChangeAnswer = z.infer<typeof changeAnswer>;

/** One scene that is different in the new video. */
export type SceneChange = {
  id: string;
  /** Its place in the new video, or in the old one if it was removed. */
  number: number;
  heading: string;
  kind: "changed" | "new" | "removed";
  words: boolean;
  drawing: boolean;
};

/** The same value without empty fields and with sorted names, because Gemini writes a field that was left out before as false or []. */
function plain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value !== "object" || value === null) return value;
  const filled = Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== false && !(Array.isArray(item) && item.length === 0));
  return Object.fromEntries(filled.sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, item]) => [name, plain(item)]));
}
const same = (a: unknown, b: unknown) => isDeepStrictEqual(plain(a), plain(b));

function drawingOf({ background, ground, parts, moves }: VersionScene, withCues: boolean) {
  return { background, ground, parts, moves: withCues ? moves : moves.map(({ when: _, ...move }) => move) };
}

/** What is different between two versions. New words move the cues along, which alone is no new drawing. */
export function compareScenes(before: VersionScene[], after: VersionScene[]) {
  const changes = after.flatMap((scene, i): SceneChange[] => {
    const old = before.find(({ id }) => id === scene.id), about = { id: scene.id, number: i + 1, heading: scene.heading };
    if (!old) return [{ ...about, kind: "new", words: true, drawing: true }];
    const words = old.narration !== scene.narration;
    const drawing = !same(drawingOf(old, !words), drawingOf(scene, !words));
    return words || drawing || old.heading !== scene.heading ? [{ ...about, kind: "changed", words, drawing }] : [];
  });
  const removed = before.flatMap(({ id, heading }, i): SceneChange[] =>
    after.some((scene) => scene.id === id) ? [] : [{ id, number: i + 1, heading, kind: "removed", words: false, drawing: false }]);
  const kept = (list: VersionScene[], other: VersionScene[]) => list.map(({ id }) => id).filter((id) => other.some((scene) => scene.id === id));
  return { changes: [...changes, ...removed], moved: !isDeepStrictEqual(kept(before, after), kept(after, before)) };
}

/** How long the new video will be. Scenes with the same words keep their real length, and the others are estimated at the pace of this video. */
export function lengthAfter(before: VersionScene[], times: SceneTime[], after: VersionScene[]) {
  const real = new Map(times.map(({ sceneId, start, end }) => [sceneId, end - start]));
  const guessed = before.reduce((sum, { narration }) => sum + sceneSeconds(narration), 0);
  const pace = guessed ? [...real.values()].reduce((sum, seconds) => sum + seconds, 0) / guessed : 1;
  return after.reduce((sum, { id, narration }) => {
    const old = before.find((scene) => scene.id === id);
    return sum + ((old?.narration === narration && real.get(id)) || sceneSeconds(narration) * pace);
  }, 0);
}

/**
 * Puts Gemini's changes into the video. Every scene that it did not name stays exactly as it was.
 * Without `content` the answer cannot be used. With it, `problems` are flaws of the drawings that were not there before.
 */
export function applyChange(before: VersionContent, answer: ChangeAnswer): { content?: VersionContent; problems: string[] } {
  const problems: string[] = [], written = new Map<string, VersionScene>();
  const order = answer.order.length ? answer.order : before.scenes.map(({ id }) => id);
  if (new Set(order).size !== order.length) problems.push('"order" names a scene twice.');
  if (!order.length || order.length > maxScenes) problems.push(`The video needs 1 to ${maxScenes} scenes.`);
  for (const scene of answer.scenes) {
    if (written.has(scene.id)) problems.push(`Two scenes have the id "${scene.id}".`);
    if (!order.includes(scene.id)) problems.push(`Scene "${scene.id}" is missing in "order".`);
    const old = before.scenes.find(({ id }) => id === scene.id);
    // A scene that comes back as it was is not touched, not even by the small repairs.
    if (old && same(old, { ...scene, visual: "drawing" })) {
      written.set(scene.id, old);
      continue;
    }
    const { data, error } = versionScene.safeParse(JSON.parse(JSON.stringify({ ...tidyScene(scene), visual: "drawing" })));
    if (data) written.set(scene.id, data);
    else problems.push(`Scene "${scene.id}" cannot be read: ${error.issues[0]?.path.join(".")} ${error.issues[0]?.message}.`);
  }
  for (const id of order)
    if (!written.has(id) && !answer.scenes.some((scene) => scene.id === id) && !before.scenes.some((scene) => scene.id === id)) problems.push(`"order" names "${id}", which does not exist.`);
  if (problems.length) return { problems };

  const scenes = order.map((id) => written.get(id) ?? before.scenes.find((scene) => scene.id === id)!);
  // The video shows its title during the first scene, so the title moves along when another scene comes first.
  const first = scenes[0]!, title = before.scenes[0]!.heading;
  if (first.id !== before.scenes[0]!.id && !written.has(first.id)) scenes[0] = { ...first, heading: title };
  const { changes, moved } = compareScenes(before.scenes, scenes);
  if (!changes.length && !moved) return { problems: ["Nothing is different from the video as it is now."] };

  for (const [i, scene] of scenes.entries()) {
    if (!changes.some(({ id }) => id === scene.id)) continue;
    // The first heading is the title, which may be longer than the others.
    const check = (one: DrawingScene) => sceneProblems(i === 0 ? { ...one, heading: "" } : one);
    const old = before.scenes.find(({ id }) => id === scene.id), known = old ? check(old) : [];
    problems.push(...check(scene).filter((problem) => !known.includes(problem)));
    if (i === 0 && scene.heading.length > maxHeading) problems.push(`Scene "${scene.id}": the title has ${scene.heading.length} letters. Use at most ${maxHeading}.`);
  }
  return { content: { scenes, claims: claimsAfter(before, scenes, answer, changes) }, problems };
}

/** A claim stays while its words are still spoken. New ones from Gemini are open, also when they replace a checked one. */
function claimsAfter(before: VersionContent, scenes: VersionScene[], answer: ChangeAnswer, changes: SceneChange[]): Claim[] {
  const spoken = (id: string) => changes.some((change) => change.id === id && change.words);
  const kept = before.claims.filter(({ sceneId, text }) => {
    const scene = scenes.find(({ id }) => id === sceneId);
    return scene && (!spoken(sceneId) || findCue(scene.narration, text) >= 0);
  });
  const used = new Set(kept.map(({ id }) => id));
  const added = answer.claims.filter(({ scene, text }) => spoken(scene) && !kept.some((claim) => claim.sceneId === scene && claim.text === text)).slice(0, 10);
  let number = 0;
  return [...kept, ...added.map(({ scene, text, reason }): Claim => {
    do number++; while (used.has(`c${number}`));
    return { id: `c${number}`, sceneId: scene, text: text.slice(0, 500), reason: reason.slice(0, 500), state: "open" };
  })];
}

export const isTooLong = (seconds: number) => seconds > maxSeconds;
