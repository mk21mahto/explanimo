import { z } from "zod";
import type { Defaults } from "./account-rules.ts";
import { findCue, moveSchema, partSchema, plainWords, sceneSchema, type DrawingScene, type Move, type Part, type Storyboard } from "./drawing.ts";

/** A video can never be longer than this, so that Instagram accepts it. */
export const maxSeconds = 99;
export const maxScenes = 12;
export const maxNarration = 1000;
/** The longest on-screen text that can be typed. It fits on two lines. */
export const maxHeading = 45;

const word = z.string().max(500);

/** One scene as it is saved. So far every scene is a drawing. */
export const versionScene = z.strictObject({
  id: word.min(1),
  visual: z.literal("drawing"),
  heading: word,
  narration: z.string().max(maxNarration),
  background: sceneSchema.shape.background,
  ground: sceneSchema.shape.ground,
  parts: z.array(z.strictObject({ ...partSchema.shape, id: word.min(1), text: word.optional(), overlaps: z.array(word).max(30).optional() })).max(30),
  moves: z.array(z.strictObject({ ...moveSchema.shape, part: word, when: word })).max(60),
});
export type VersionScene = z.infer<typeof versionScene>;

/** Something the narration says that the person should check. */
export const claim = z.strictObject({
  id: word.min(1),
  sceneId: word,
  text: word,
  reason: word,
  state: z.enum(["open", "checked", "removed"]),
});
export type Claim = z.infer<typeof claim>;

const different = (list: { id: string }[]) => new Set(list.map(({ id }) => id)).size === list.length;
const saveNumber = z.int().min(0);

/** What `PATCH /api/versions/[id]` accepts. A list is always sent whole. */
export const versionChange = z.strictObject({
  saveNumber,
  set: z.strictObject({
    scenes: z.array(versionScene).min(1).max(maxScenes).refine(different, "Two scenes have the same id").optional(),
    claims: z.array(claim).max(200).refine(different, "Two claims have the same id").optional(),
  }),
});
export type VersionChange = z.infer<typeof versionChange>;

/** What `POST /api/versions/[id]/create-video` accepts. */
export const videoRequest = z.strictObject({ saveNumber, continueWithOpenClaims: z.boolean().optional() });

export type VersionContent = { scenes: VersionScene[]; claims: Claim[] };

/** A version and a job as the browser sees them. */
export type Version = VersionContent & {
  id: string;
  number: number;
  state: "draft" | "locked";
  saveNumber: number;
  targetSeconds: Defaults["targetSeconds"];
};
/** What the job that makes a video is doing. */
export type JobStep = "voice" | "timing" | "render" | "verify";
export type VoiceProgress = "waiting" | "working" | "done";
/** When a scene starts and ends in the finished video, in seconds. */
export type SceneTime = { sceneId: string; start: number; end: number };
/** A suggested change that was confirmed is `applied`. If its video fails or is cancelled, it is `proposed` again. */
export type ChangeState = "proposed" | "applied" | "dismissed";
export type JobState = "queued" | "running" | "done" | "failed" | "cancelled";

/** The requirements plan about 150 words for a minute, pauses included. A scene without words stays for 3 seconds. */
export const sceneSeconds = (narration: string) => Math.max(3, plainWords(narration).length / 2.5);
export const estimatedSeconds = (scenes: Pick<VersionScene, "narration">[]) =>
  Math.round(scenes.reduce((sum, { narration }) => sum + sceneSeconds(narration), 0));

/** What would stop "Create video". */
export const versionProblems = (scenes: VersionScene[]) => (estimatedSeconds(scenes) > maxSeconds ? [{ code: "too_long" as const }] : []);

/** Claims that nobody has checked yet. A deleted scene takes its claims along. */
export const openClaims = ({ scenes, claims }: VersionContent) =>
  claims.filter(({ state, sceneId }) => state === "open" && scenes.some(({ id }) => id === sceneId));

/** Turns what Gemini wrote into scenes that can be saved. A scene that cannot be read is left out. */
export function toContent({ title, scenes, claims = [] }: Storyboard): VersionContent {
  const used = new Set<string>();
  const read = scenes.flatMap((scene, i): VersionScene[] => {
    const id = scene.id && !used.has(scene.id) ? scene.id : `scene-${i + 1}`;
    // The video shows its title during the first scene, so the title is the text of that scene.
    const { data } = versionScene.safeParse({ ...scene, id, visual: "drawing", heading: i === 0 ? title : scene.heading });
    if (!data || used.has(id)) return [];
    used.add(id);
    return [data];
  }).slice(0, maxScenes);
  const known = claims.filter(({ scene }) => read.some(({ id }) => id === scene)).slice(0, 10);
  return {
    scenes: read,
    claims: known.map(({ scene, text, reason }, i) => ({ id: `c${i + 1}`, sceneId: scene, text: text.slice(0, 500), reason: reason.slice(0, 500), state: "open" })),
  };
}

/** The shortest words that name exactly this place in the narration. */
function cueAt(narration: string, place: number) {
  const words = plainWords(narration);
  const cues = [1, 2, 3, 4].map((length) => words.slice(place, place + length).join(" "));
  return cues.find((cue) => findCue(narration, cue) === place) ?? cues.at(-1)!;
}

/** For each old word its place among the new words, or -1 if it is gone. */
function followWords(before: string[], after: string[]) {
  // best[i][k] is the longest run of words, gaps allowed, that both texts share from word i and word k on.
  const best = Array.from({ length: before.length + 1 }, () => new Array<number>(after.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i--)
    for (let k = after.length - 1; k >= 0; k--)
      best[i]![k] = before[i] === after[k] ? best[i + 1]![k + 1]! + 1 : Math.max(best[i + 1]![k]!, best[i]![k + 1]!);
  const places = new Array<number>(before.length).fill(-1);
  for (let i = 0, k = 0; i < before.length && k < after.length;) {
    if (before[i] === after[k]) places[i++] = k++;
    else if (best[i + 1]![k]! >= best[i]![k + 1]!) i++;
    else k++;
  }
  return places;
}

/**
 * Changes the narration and keeps every movement at its place in the sentence.
 * A movement whose words are gone starts at the words that now stand there.
 */
export function withNarration<Scene extends Pick<DrawingScene, "narration" | "moves">>(scene: Scene, narration: string): Scene {
  const after = plainWords(narration);
  // Without words there is nothing to hold on to. The movements find a new place when words return.
  if (after.length === 0) return { ...scene, narration };
  const places = followWords(plainWords(scene.narration), after);

  const moves = scene.moves.map((move, i): Move => {
    const old = findCue(scene.narration, move.when);
    let place = Math.floor((i * after.length) / scene.moves.length);
    if (old >= 0) {
      // A word that is gone takes a place between its nearest neighbours that are still there.
      let left = old, right = old;
      while (left >= 0 && places[left]! < 0) left--;
      while (right < places.length && places[right]! < 0) right++;
      const from = left < 0 ? -1 : places[left]!, to = right < places.length ? places[right]! : after.length;
      place = left === right ? from : Math.min(to, from + 1 + Math.floor(((old - left - 1) * (to - from - 1)) / (right - left - 1)));
    }
    place = Math.min(place, after.length - 1);
    return findCue(narration, move.when) === place ? move : { ...move, when: cueAt(narration, place) };
  });
  return { ...scene, narration, moves };
}

const doing: Record<Move["do"], string> = {
  appear: "appears", move: "moves", draw: "is drawn", grow: "grows", split: "splits", scatter: "scatters",
  fill: "fills", empty: "empties", highlight: "pulses", fade: "disappears",
};
const nameOf = (part: Part) => {
  if (part.type === "label") return `“${part.text ?? ""}”`;
  if (part.type === "icon") return `${part.icon ?? "icon"} picture`;
  return part.type === "path" ? "dotted line" : part.type;
};

/** What moves in a scene, in words, in the order in which it happens. */
export function describeMoves({ narration, parts, moves }: Pick<DrawingScene, "narration" | "parts" | "moves">) {
  const texts = moves
    .map((move) => ({ move, part: parts.find(({ id }) => id === move.part), place: findCue(narration, move.when) }))
    .sort((a, b) => a.place - b.place)
    .flatMap(({ move, part }) => (part ? [`${nameOf(part)} ${move.do === "grow" && (move.by ?? 1.3) < 1 ? "shrinks" : doing[move.do]}`] : []));
  const text = [...new Set(texts)].join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
