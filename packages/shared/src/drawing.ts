import { z } from "zod";

/** A drawing is a square of 12 by 12 units. [0, 0] is the top left corner. */
export const GRID = 12;
export const GROUND_Y = 10.4;
const EDGE = 0.3;
const LABEL_HEIGHT = 0.8;
const LABEL_WIDTH_PER_LETTER = 0.325;

/** Width and height of each part when its longest side is 1. */
export const partShapes = {
  person: [0.6, 1],
  head: [0.86, 1],
  brain: [1, 0.8],
  heart: [1, 0.9],
  sun: [1, 1],
  moon: [1, 1],
  cloud: [1, 0.6],
  tree: [0.7, 1],
  plant: [0.6, 1],
  mountain: [1, 0.7],
  house: [1, 0.9],
  city: [1, 0.8],
  globe: [1, 1],
  water: [1, 0.35],
  particles: [1, 1],
  icon: [1, 1],
  bubble: [1, 0.8],
  ring: [1, 1],
  jar: [0.75, 1],
  gear: [1, 1],
  stairs: [1, 0.8],
  bars: [1, 0.8],
  clock: [1, 1],
  signal: [1, 1],
  scales: [1, 0.9],
} as const satisfies Record<string, readonly [number, number]>;

export const lineTypes = ["arrow", "path", "line"] as const;
export const partTypes = [...(Object.keys(partShapes) as (keyof typeof partShapes)[]), ...lineTypes, "label"] as const;
export const colors = ["navy", "blue", "red", "orange", "yellow", "green", "purple", "grey", "white"] as const;
export const backgrounds = ["light", "warm", "sky", "night"] as const;
export const grounds = ["none", "grass", "floor"] as const;
export const poses = ["stand", "walk", "sit", "cheer", "slump", "reach", "think"] as const;
export const actions = ["appear", "move", "draw", "grow", "split", "scatter", "fill", "empty", "highlight", "fade"] as const;
export const iconNames = [
  "airplane", "alarm", "award", "bed", "bike", "book", "briefcase", "bulb", "calendar", "camera", "car", "chat", "check",
  "coffee", "coins", "compass", "cross", "dumbbell", "eye", "flag", "flame", "food", "gift", "hand", "handshake", "key", "leaf",
  "lock", "luggage", "map", "medicine", "message", "microscope", "music", "palette", "pencil", "phone", "photo", "pin", "puzzle",
  "question", "repeat", "rocket", "search", "shield", "ship", "smile", "sad", "snowflake", "star", "target", "tent", "thermometer",
  "train", "trophy", "umbrella", "users", "warning", "wifi", "zap",
] as const;

const point = z.tuple([z.number(), z.number()]);

export const partSchema = z.object({
  id: z.string().min(1),
  type: z.enum(partTypes),
  at: point.describe("Centre of the part. For arrow, path and line: where it starts"),
  size: z.number().optional().describe("Longest side in units. Not for label, arrow, path or line"),
  to: point.optional().describe("Only for arrow, path and line: where it ends"),
  color: z.enum(colors),
  text: z.string().optional().describe("Only for label (required) and bubble"),
  icon: z.enum(iconNames).optional().describe("Only for icon (required) and bubble"),
  pose: z.enum(poses).optional().describe("Only for person"),
  faces: z.enum(["left", "right"]).optional().describe("Only for person and head"),
  standing: z.boolean().optional().describe("True puts the bottom of the part on the ground line"),
  overlaps: z.array(z.string()).optional().describe("Ids of parts this one covers on purpose"),
});

export const moveSchema = z.object({
  part: z.string(),
  do: z.enum(actions),
  when: z.string().describe("Words copied exactly from the narration"),
  to: point.optional().describe("Only for move: the new centre"),
  by: z.number().optional().describe("Only for grow: the new size compared with the first size, from 0.4 to 2"),
});

export const sceneSchema = z.object({
  id: z.string(),
  heading: z.string(),
  narration: z.string(),
  background: z.enum(backgrounds),
  ground: z.enum(grounds),
  parts: z.array(partSchema),
  moves: z.array(moveSchema),
});

/** Something the person should check before the video is made. Only asked for in the app, not in the drawing test. */
export const claimSchema = z.object({ scene: z.string(), text: z.string(), reason: z.string() });

export const storyboardSchema = z.object({ title: z.string(), scenes: z.array(sceneSchema), claims: z.array(claimSchema).optional() });

export type Part = z.infer<typeof partSchema>;
export type Move = z.infer<typeof moveSchema>;
export type DrawingScene = z.infer<typeof sceneSchema>;
export type Storyboard = z.infer<typeof storyboardSchema>;
export type Point = [number, number];
export type Box = { left: number; top: number; right: number; bottom: number };

export const isLine = (part: Part) => (lineTypes as readonly string[]).includes(part.type);

/** The movements the picture can show for a part. Lines and labels are simpler than the other parts. */
export function supportedActions(part: Part): readonly (typeof actions)[number][] {
  if (isLine(part)) return ["appear", "draw", "fade"];
  if (part.type === "label") return ["appear", "draw", "move", "highlight", "fade"];
  return actions;
}

/** Width and height of a part in units. */
export function partSize(part: Part): Point {
  if (part.type === "label") return [(part.text ?? "").length * LABEL_WIDTH_PER_LETTER, LABEL_HEIGHT];
  if (isLine(part)) return [0, 0];
  const [width, height] = partShapes[part.type as keyof typeof partShapes];
  const size = part.size ?? 3;
  return [width * size, height * size];
}

/** Where the feet of a person are on the stairs at this x, or undefined next to the stairs. */
function stepUnderFeet(person: Part, x: number, scene: Pick<DrawingScene, "ground" | "parts">): number | undefined {
  for (const stairs of scene.parts) {
    if (stairs.type !== "stairs") continue;
    const bothStand = person.standing && stairs.standing && scene.ground !== "none";
    if (!bothStand && !person.overlaps?.includes(stairs.id) && !stairs.overlaps?.includes(person.id)) continue;
    const [width, height] = partSize(stairs);
    const along = (x - (stairs.at[0] - width / 2)) / width;
    if (along < 0 || along > 1) continue;
    const bottom = stairs.standing && scene.ground !== "none" ? GROUND_Y : stairs.at[1] + height / 2;
    // The picture has 4 equal steps. Between two steps the person rises over a short distance instead of jumping.
    const step = Math.min(3, Math.floor(along * 4)), into = along * 4 - step;
    return bottom - height * ((step + Math.min(1, into / 0.35)) / 4);
  }
  return undefined;
}

/**
 * The centre of a part, after the ground has been taken into account.
 * A standing part stays on the ground when it grows, and a person climbs the stairs.
 */
export function partCentre(part: Part, scene: Pick<DrawingScene, "ground" | "parts">, at: Point = part.at, scale = 1): Point {
  const half = (partSize(part)[1] * scale) / 2;
  const step = part.type === "person" ? stepUnderFeet(part, at[0], scene) : undefined;
  if (step !== undefined) return [at[0], step - half];
  return part.standing && scene.ground !== "none" ? [at[0], GROUND_Y - half] : at;
}

/** The words of a text without punctuation, so that a cue can be found in the narration. */
export const plainWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^\p{L}\p{N}%$]+/u)
    .filter(Boolean);

/** The place of the first word of a cue in the narration, or -1. */
export function findCue(narration: string, cue: string): number {
  const words = plainWords(narration);
  const wanted = plainWords(cue);
  if (wanted.length === 0) return -1;
  return words.findIndex((_, i) => wanted.every((word, k) => words[i + k] === word));
}

/**
 * Repairs small mistakes without asking the AI again. Bigger mistakes go back to the AI.
 * - Parts that are at most one unit outside the picture move back in.
 * - A person who stops just behind the top of the stairs stops on the top step.
 * - A heart or signal that belongs to a person but covers the head moves to the chest.
 * - A signal, heart or bubble that belongs to a person goes along when the person moves, and so does its label.
 * - A ring grows with the thing inside it, and stairs do not have the colour of the person on them.
 * - A jar empties when the drawing shows a loss.
 * - A label, icon, sun, moon or cloud that covers something by mistake moves to the nearest free place.
 */
export function tidyScene(scene: DrawingScene): DrawingScene {
  const count = (candidate: DrawingScene) => sceneProblems(candidate).length;
  let best = scene, fewest = count(scene);
  // Each repair stays only if the finished scene has no more problems than without it.
  for (const repair of [(same: DrawingScene) => same, fixPeople, fixFollowers, fixRings, fixColours, fixJars]) {
    const repaired = repair(best);
    if (repaired === best && best !== scene) continue;
    const candidate = freePlaces(pullInside(repaired)), problems = count(candidate);
    if (problems <= fewest) [best, fewest] = [candidate, problems];
  }
  return best;
}

/** Moves labels and small pictures that cover something to the nearest free place. */
function freePlaces(scene: DrawingScene): DrawingScene {
  let tidy = scene;
  const moved = new Set(scene.moves.filter((move) => move.do === "move").map((move) => move.part));
  for (const part of tidy.parts.filter(({ id, type }) => ["label", "icon", "sun", "moon", "cloud"].includes(type) && !moved.has(id))) {
    const withPartAt = (at: Point) => ({ ...tidy, parts: tidy.parts.map((other) => (other.id === part.id ? { ...other, at } : other)) });
    const problemsAt = (at: Point) => sceneProblems(withPartAt(at)).filter((text) => text.includes(`"${part.id}"`)).length;
    if (problemsAt(part.at) === 0) continue;
    const distance = ([x, y]: Point) => Math.hypot(x - part.at[0], y - part.at[1]);
    const rows = tidy.ground === "none" ? 44 : 37;
    const places = Array.from({ length: 45 * rows }, (_, i): Point => [0.5 + (i % 45) * 0.25, 0.7 + Math.floor(i / 45) * 0.25]);
    // A picture has a meaning where it stands, so it moves only a little.
    const near = part.type === "label" ? places : places.filter((at) => distance(at) <= 2.5);
    const free = near.sort((a, b) => distance(a) - distance(b)).find((at) => problemsAt(at) === 0);
    if (free) tidy = withPartAt(free);
  }
  return tidy;
}

function fixPeople(scene: DrawingScene): DrawingScene {
  const people = scene.parts.filter((part) => part.type === "person");
  const stairs = scene.parts.find((part) => part.type === "stairs" && part.standing);
  const moved = new Set(scene.moves.filter((move) => move.do === "move").map((move) => move.part));
  // How far each heart or signal was moved, so that an arrow that points at it can follow.
  const shifts: { from: Point; reach: number; by: Point; owner: string }[] = [];
  const shiftAt = (end: Point) => shifts.find(({ from, reach }) => Math.hypot(end[0] - from[0], end[1] - from[1]) < reach);
  const followLine = (line: Part): Part => {
    const start = shiftAt(line.at), end = line.to && shiftAt(line.to);
    if (!start && !end) return line;
    const add = (at: Point, by: Point = [0, 0]): Point => [at[0] + by[0], at[1] + by[1]];
    // The line now ends on the chest, so it may cover that person.
    const overlaps = [...(line.overlaps ?? []), (start ?? end)!.owner];
    return { ...line, at: add(line.at, start?.by), ...(line.to ? { to: add(line.to, end?.by) } : {}), overlaps };
  };
  const parts = scene.parts.map((part) => {
    if (part.type !== "heart" && part.type !== "signal") return part;
    const owner = people.find((person) => allows(person, part) && !moved.has(person.id));
    if (!owner) return part;
    const [x, y] = partCentre(owner, scene), size = owner.size ?? 3;
    const onHead = Math.abs(part.at[0] - x) < size * 0.25 && part.at[1] < y - size * 0.15 && part.at[1] > y - size * 0.6;
    if (!onHead) return part;
    const at: Point = [x, y - size * 0.06];
    shifts.push({ from: part.at, reach: (part.size ?? 3) / 2 + 0.6, by: [at[0] - part.at[0], at[1] - part.at[1]], owner: owner.id });
    return { ...part, at, standing: false };
  });
  return {
    ...scene,
    parts: parts.map((part) => (isLine(part) ? followLine(part) : part)),
    moves: scene.moves.map((move) => {
      const person = people.find(({ id }) => id === move.part);
      if (!person?.standing || !stairs || !move.to) return move;
      const width = partSize(stairs)[0], end = stairs.at[0] + width / 2;
      const justBehind = move.to[0] > end - width / 8 && move.to[0] < end + partSize(person)[0];
      return justBehind ? { ...move, to: [end - width / 8, move.to[1]] as Point } : move;
    }),
  };
}

const boxOf = (part: Part, scene: DrawingScene): Box => {
  const [x, y] = partCentre(part, scene), [width, height] = partSize(part);
  return { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
};
const gapBetween = (a: Box, b: Box) =>
  Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom));

/**
 * Takes a signal, heart or bubble along with a person who moves, but only when it clearly belongs to that person:
 * it names the person in "overlaps", or it first appears above the empty place that the person has just left.
 * In every other case the person may be walking away from it on purpose.
 */
function fixFollowers(scene: DrawingScene): DrawingScene {
  let { parts, moves } = scene;
  const still = (part: Part) => !scene.moves.some((move) => move.part === part.id && move.do === "move");
  const cue = (move: Move) => findCue(scene.narration, move.when);
  const solid = scene.parts.filter((part) => part.type !== "label" && !isLine(part));
  for (const person of scene.parts.filter((part) => part.type === "person")) {
    const steps = scene.moves.filter((move) => move.part === person.id && move.do === "move" && move.to).sort((a, b) => cue(a) - cue(b));
    const lastStep = steps.at(-1), end = lastStep?.to;
    if (!lastStep || !end) continue;
    const from = partCentre(person, scene), top = boxOf(person, scene).top;
    const entranceOf = (id: string) => moves.find((move) => move.part === id && (move.do === "appear" || move.do === "draw"));
    const appearsAfter = (id: string) => {
      const entrance = entranceOf(id);
      return entrance !== undefined && cue(entrance) >= cue(lastStep);
    };
    const above = solid.filter((part) => {
      if (!["signal", "heart", "bubble"].includes(part.type) || !still(part)) return false;
      const box = boxOf(part, scene), gap = top - box.bottom, aside = Math.abs(part.at[0] - person.at[0]);
      const isAbove = aside <= (part.type === "bubble" ? 1.5 : 0.6) && aside < Math.abs(part.at[0] - end[0]) && gap > -1.5 && gap < 1.5;
      const alone = solid.every((other) => other.id === part.id || other.id === person.id || gapBetween(box, boxOf(other, scene)) > 1);
      return isAbove && (part.overlaps?.includes(person.id) || (appearsAfter(part.id) && alone));
    });
    // A label goes along only when nothing else is as near to it.
    const labels = scene.parts.filter((label) => {
      if (label.type !== "label" || !still(label)) return false;
      const box = boxOf(label, scene);
      const nearest = [...solid].sort((a, b) => gapBetween(box, boxOf(a, scene)) - gapBetween(box, boxOf(b, scene)))[0];
      return nearest !== undefined && above.includes(nearest) && gapBetween(box, boxOf(nearest, scene)) < 1.5;
    });
    // Everything above the person goes up together when it would touch the head.
    const lift = Math.max(0, ...above.map((part) => boxOf(part, scene).bottom - (top - 0.1)));
    for (const { id, at } of [...above, ...labels]) {
      const shift = (to: Point): Point => {
        const target = partCentre(person, scene, to);
        return [at[0] + target[0] - from[0], at[1] + target[1] - from[1] - lift];
      };
      const place = (point: Point) => (parts = parts.map((other) => (other.id === id ? { ...other, at: point } : other)));
      if (appearsAfter(id)) place(shift(end));
      else {
        place([at[0], at[1] - lift]);
        moves = [...moves, ...steps.map((step) => ({ ...step, part: id, to: shift(step.to!) }))];
      }
    }
  }
  return { ...scene, parts, moves };
}

/** Words of a loss that are spoken after the jar was filled, or undefined if there are none or the jar is emptied. */
function unshownLoss(jar: Part, scene: DrawingScene): { filled: number; words: string[] } | undefined {
  const own = scene.moves.filter((move) => move.part === jar.id);
  if (jar.type !== "jar" || own.some((move) => move.do === "empty")) return undefined;
  const filled = Math.max(-1, ...own.filter((move) => move.do === "fill").map((move) => findCue(scene.narration, move.when)));
  const words = plainWords(scene.narration).slice(filled).filter((word) => losing.has(word));
  return filled >= 0 && words.length > 0 ? { filled, words } : undefined;
}

/**
 * Empties a jar when the drawing itself shows a loss after the jar was filled: something in the jar goes away,
 * and an arrow beside the jar points down at the words of the loss. The words alone can also mean drops of water.
 */
function fixJars(scene: DrawingScene): DrawingScene {
  const added = scene.parts.flatMap((jar): Move[] => {
    const loss = unshownLoss(jar, scene);
    if (!loss) return [];
    const box = boxOf(jar, scene), later = (move: Move) => findCue(scene.narration, move.when) > loss.filled;
    const partOf = (move: Move) => scene.parts.find(({ id }) => id === move.part);
    const goesAway = scene.moves.some((move) => (move.do === "fade" || move.do === "scatter") && later(move) && partOf(move)?.overlaps?.includes(jar.id));
    const arrow = scene.moves.find((move) => {
      const part = partOf(move);
      if (part?.type !== "arrow" || !part.to || !later(move) || !["draw", "appear"].includes(move.do)) return false;
      const beside = part.to[0] < box.left || part.to[0] > box.right;
      return beside && part.to[1] > part.at[1] && plainWords(move.when).some((word) => losing.has(word));
    });
    return goesAway && arrow ? [{ part: jar.id, do: "empty", when: arrow.when }] : [];
  });
  return added.length > 0 ? { ...scene, moves: [...scene.moves, ...added] } : scene;
}

/** The size a ring needs to go around what is inside it at the start, also after that has grown. A ring may mark the middle of a bigger part. */
function ringNeeds(ring: Part, scene: DrawingScene): number {
  const inside = scene.parts.filter(
    (part) => part.id !== ring.id && !isLine(part) && !["label", "ring", "signal"].includes(part.type) && !part.standing && Math.hypot(part.at[0] - ring.at[0], part.at[1] - ring.at[1]) < 0.5,
  );
  const sizes = inside.filter((part) => Math.max(...partSize(part)) < (ring.size ?? 3)).map((part) => Math.max(1, ...scene.moves.filter((move) => move.part === part.id && move.do === "grow").map((move) => move.by ?? 1.3)) * Math.max(...partSize(part)));
  return Math.max(0, ...sizes) * 1.2;
}

function fixRings(scene: DrawingScene): DrawingScene {
  return {
    ...scene,
    parts: scene.parts.map((part) => {
      if (part.type !== "ring") return part;
      const needed = ringNeeds(part, scene), size = part.size ?? 3;
      // A small part that turns into a very big one is a mistake for the AI to solve.
      return needed > size && needed < size * 1.5 ? { ...part, size: needed } : part;
    }),
  };
}

function fixColours(scene: DrawingScene): DrawingScene {
  return {
    ...scene,
    parts: scene.parts.map((part) => {
      if (part.type !== "stairs") return part;
      const only = { ...scene, parts: scene.parts.filter((other) => other.type !== "stairs" || other.id === part.id) };
      const climbers = scene.parts.filter((other) => {
        const places = [other.at, ...scene.moves.filter((move) => move.part === other.id && move.do === "move" && move.to).map((move) => move.to!)];
        return other.type === "person" && places.some(([x]) => stepUnderFeet(other, x, only) !== undefined);
      });
      if (climbers.length === 0) return part;
      // Legs are navy or white, so stairs in those colours would hide them.
      const taken = new Set<Part["color"]>(["navy", "white", ...climbers.map((person) => person.color)]);
      return taken.has(part.color) ? { ...part, color: (["grey", "purple", "orange"] as const).find((color) => !taken.has(color)) ?? part.color } : part;
    }),
  };
}

function pullInside(scene: DrawingScene): DrawingScene {
  const inside = (value: number, half: number) => {
    const fixed = Math.min(Math.max(value, EDGE + half), GRID - EDGE - half);
    return Math.abs(fixed - value) <= 1 && half * 2 <= GRID - 2 * EDGE ? fixed : value;
  };
  const place = (part: Part, [x, y]: Point): Point => {
    const [width, height] = partSize(part);
    return [inside(x, width / 2), inside(y, height / 2)];
  };
  return {
    ...scene,
    parts: scene.parts.map((part) => ({ ...part, at: place(part, part.at), ...(part.to ? { to: place(part, part.to) } : {}) })),
    moves: scene.moves.map((move) => {
      const part = scene.parts.find(({ id }) => id === move.part);
      return part && move.to ? { ...move, to: place(part, move.to) } : move;
    }),
  };
}

type Placed = { part: Part; box: Box };
type Frame = { name: string; placed: Placed[]; lines: Part[] };

/** Where everything is at the start, and again after each cue. */
function frames(scene: DrawingScene): Frame[] {
  const state = new Map(
    scene.parts.map((part) => {
      const later = scene.moves.some((move) => move.part === part.id && (move.do === "appear" || move.do === "draw"));
      return [part.id, { part, at: part.at, scale: 1, visible: !later }];
    }),
  );
  const snapshot = (name: string): Frame => ({
    name,
    lines: [...state.values()].filter(({ part, visible }) => visible && isLine(part)).map(({ part }) => part),
    placed: [...state.values()]
      .filter(({ part, visible }) => visible && !isLine(part))
      .map(({ part, at: target, scale }) => {
        const [width, height] = partSize(part);
        const at = partCentre(part, scene, target, scale);
        return {
          part,
          box: {
            left: at[0] - (width * scale) / 2,
            right: at[0] + (width * scale) / 2,
            top: at[1] - (height * scale) / 2,
            bottom: at[1] + (height * scale) / 2,
          },
        };
      }),
  });

  const result = [snapshot("at the start")];
  const ordered = scene.moves
    .map((move) => ({ move, index: findCue(scene.narration, move.when) }))
    .sort((a, b) => a.index - b.index);
  ordered.forEach(({ move, index }, i) => {
    const entry = state.get(move.part);
    if (!entry) return;
    if (move.do === "appear" || move.do === "draw") entry.visible = true;
    if (move.do === "fade" || move.do === "scatter") entry.visible = entry.part.type === "particles" && move.do === "scatter";
    if (move.do === "move" && move.to) entry.at = move.to;
    if (move.do === "grow") entry.scale = move.by ?? 1.3;
    // Moves with the same cue happen together, so only the picture after the last of them counts.
    if (ordered[i + 1]?.index !== index) result.push(snapshot(`after "${move.when}"`));
  });
  return result;
}

const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const area = (box: Box) => (box.right - box.left) * (box.bottom - box.top);
const onStairs = (a: Part, b: Part) => a.type === "person" && b.type === "stairs";
const allows = (a: Part, b: Part) => onStairs(a, b) || onStairs(b, a) || a.overlaps?.includes(b.id) || b.overlaps?.includes(a.id);

/** How much of a line runs across a box, in units. */
function crossing(line: Part, box: Box): number {
  const [x1, y1] = line.at, [x2, y2] = line.to ?? line.at;
  const steps = 60;
  let inside = 0;
  for (let i = 0; i <= steps; i++) {
    const x = x1 + ((x2 - x1) * i) / steps, y = y1 + ((y2 - y1) * i) / steps;
    if (x > box.left && x < box.right && y > box.top && y < box.bottom) inside++;
  }
  return (inside / steps) * Math.hypot(x2 - x1, y2 - y1);
}
const roundParts = ["sun", "moon", "icon", "globe", "clock", "gear"];

/** True when a part touches the head of a person. */
function touchesHead(person: Placed, other: Placed): boolean {
  const height = person.box.bottom - person.box.top, slump = person.part.pose === "slump";
  const lean = slump ? height * 0.1 * (person.part.faces === "left" ? -1 : 1) : 0;
  const x = (person.box.left + person.box.right) / 2 + lean, y = person.box.top + height * (slump ? 0.21 : 0.12);
  const radius = height * 0.11, { left, right, top, bottom } = other.box;
  if (roundParts.includes(other.part.type)) return Math.hypot((left + right) / 2 - x, (top + bottom) / 2 - y) < radius + (right - left) / 2;
  return Math.hypot(x - Math.min(Math.max(x, left), right), y - Math.min(Math.max(y, top), bottom)) < radius;
}
const round = (n: number) => Math.round(n * 10) / 10;

const losing = new Set(["drops", "dropped", "drains", "drained", "empties", "emptied", "leaks", "vanishes"]);

/** Things that may be wrong. They are worth a look, but not a new request, because words have more than one meaning. */
export function sceneHints(scene: DrawingScene): string[] {
  return scene.parts.flatMap((part) => {
    const loss = unshownLoss(part, scene);
    return loss ? [`Scene "${scene.id}": the narration says "${loss.words[0]}", but "${part.id}" stays full. If something is lost there, let it "empty" at those words.`] : [];
  });
}

/** Everything wrong with one scene, in words that can be sent back to the AI. */
export function sceneProblems(scene: DrawingScene): string[] {
  const problems = new Set<string>();
  const ids = new Set(scene.parts.map((part) => part.id));
  const add = (text: string) => problems.add(`Scene "${scene.id}": ${text}`);

  if (ids.size !== scene.parts.length) add("two parts have the same id.");
  if (scene.parts.length < 3 || scene.parts.length > 8) add(`has ${scene.parts.length} parts. Use 3 to 8.`);
  if (scene.moves.length < 3) add("has fewer than 3 moves.");
  if (scene.heading.length > 26) add(`the heading has ${scene.heading.length} letters. Use at most 26.`);

  for (const part of scene.parts) {
    if (part.type === "label" && !part.text) add(`label "${part.id}" has no text.`);
    if (part.type === "icon" && !part.icon) add(`icon "${part.id}" names no icon.`);
    if (part.type === "bubble" && !part.icon && !part.text) add(`bubble "${part.id}" is empty.`);
    if (part.type === "bubble" && !part.icon && (part.text?.length ?? 0) > 12) add(`bubble "${part.id}" holds at most 12 letters.`);
    if (part.type === "label" && (part.text?.length ?? 0) > 22) add(`label "${part.id}" has more than 22 letters.`);
    if (part.size !== undefined && (part.size < 1 || part.size > 11)) add(`"${part.id}" has size ${part.size}. Use 1 to 11.`);
    if (isLine(part)) {
      if (!part.to) add(`"${part.id}" needs "to".`);
      for (const [x, y] of [part.at, part.to ?? part.at])
        if (x < EDGE || y < EDGE || x > GRID - EDGE || y > GRID - EDGE) add(`"${part.id}" leaves the picture.`);
    }
    for (const id of part.overlaps ?? []) if (!ids.has(id)) add(`"${part.id}" overlaps "${id}", which does not exist.`);
  }

  for (const move of scene.moves) {
    if (!ids.has(move.part)) add(`a move names "${move.part}", which does not exist.`);
    const part = scene.parts.find(({ id }) => id === move.part);
    if (part && !supportedActions(part).includes(move.do))
      add(`"${part.id}" is a ${part.type} and cannot do "${move.do}". It can only do ${supportedActions(part).join(", ")}.`);
    if (findCue(scene.narration, move.when) < 0) add(`the cue "${move.when}" is not in the narration.`);
    if (move.do === "move" && !move.to) add(`the move of "${move.part}" needs "to".`);
    if (move.do === "grow" && move.by !== undefined && (move.by < 0.4 || move.by > 2)) add(`"${move.part}" grows by ${move.by}. Use 0.4 to 2.`);
  }

  for (const part of scene.parts) {
    const starts = (...kinds: Move["do"][]) => scene.moves.filter((move) => move.part === part.id && kinds.includes(move.do)).map((move) => findCue(scene.narration, move.when));
    // Particles stay visible after they scatter.
    const gone = part.type === "particles" ? starts("fade") : starts("fade", "scatter");
    if (starts("appear", "draw").length === 0 && gone.some((index) => index >= 0 && index < 4))
      add(`"${part.id}" is gone before anyone has seen it. Remove it when the narration says that it goes away.`);
    if (part.type === "ring" && ringNeeds(part, scene) > (part.size ?? 3) + 0.01) add(`ring "${part.id}" is too small for what is inside it at the end.`);
  }

  const all = frames(scene);
  // Each problem is reported once, for the first moment it happens.
  const seen = new Set<string>();
  const once = (key: string, text: string) => {
    if (!seen.has(key)) add(text);
    seen.add(key);
  };
  for (const { name, placed, lines } of all) {
    for (const [i, { part, box }] of placed.entries()) {
      if (box.left < EDGE - 0.01 || box.top < EDGE - 0.01 || box.right > GRID - EDGE + 0.01 || box.bottom > GRID - EDGE + 0.01)
        once(part.id, `${name}, "${part.id}" leaves the picture. It covers x ${round(box.left)} to ${round(box.right)} and y ${round(box.top)} to ${round(box.bottom)}, and must stay between ${EDGE} and ${GRID - EDGE}.`);
      for (const line of part.type === "ring" ? [] : lines)
        if (!allows(part, line) && crossing(line, box) > 1)
          once(`${part.id} ${line.id}`, `${name}, "${line.id}" runs across "${part.id}". Let it start and end beside the part.`);
      for (const other of placed.slice(i + 1)) {
        const common = shared(box, other.box);
        const pair = `"${part.id}" and "${other.part.id}"`;
        const labels = [part, other.part].filter((p) => p.type === "label").length;
        const key = `${part.id} ${other.part.id}`;
        if (labels === 2 && common > 0) once(key, `${name}, labels ${pair} overlap.`);
        if (labels === 1 && common > 0.15) once(key, `${name}, ${pair} overlap, which makes the label hard to read. Move the label to an empty place.`);
        const person = [placed[i]!, other].find((entry) => entry.part.type === "person"), thing = person === other ? placed[i]! : other;
        if (person && ["sun", "moon", "cloud", "icon", "globe", "clock", "gear", "bubble"].includes(thing.part.type) && !allows(part, other.part) && touchesHead(person, thing))
          once(key, `${name}, "${thing.part.id}" touches the head of "${person.part.id}". Leave space between them.`);
        else if (labels === 0 && !allows(part, other.part) && common / Math.min(area(box), area(other.box)) > 0.2)
          once(key, `${name}, ${pair} cover each other. Move them apart, or list the id in "overlaps" if it is on purpose.`);
      }
    }
  }

  const last = all.at(-1)!;
  const xs = [...last.placed.flatMap(({ box }) => [box.left, box.right]), ...last.lines.flatMap((line) => [line.at[0], line.to?.[0] ?? line.at[0]])];
  const ys = [...last.placed.flatMap(({ box }) => [box.top, box.bottom]), ...last.lines.flatMap((line) => [line.at[1], line.to?.[1] ?? line.at[1]])];
  const width = Math.max(...xs) - Math.min(...xs), height = Math.max(...ys) - Math.min(...ys);
  if (width < 8 || height < 7) add(`at the end the drawing covers only ${round(width)} by ${round(height)} units. Make the parts bigger and use at least 8 by 7.`);
  const biggest = Math.max(...last.placed.filter(({ part }) => part.type !== "label").map(({ box }) => Math.max(box.right - box.left, box.bottom - box.top)));
  if (biggest < 4.5) add(`the biggest part at the end is only ${round(biggest)} units. Make the main part at least 5.`);
  return [...problems];
}

export const storyboardHints = (storyboard: Storyboard) => storyboard.scenes.flatMap(sceneHints);

export function storyboardProblems(storyboard: Storyboard, sceneCount: number): string[] {
  const problems = storyboard.scenes.flatMap(sceneProblems);
  if (storyboard.scenes.length !== sceneCount) problems.unshift(`There are ${storyboard.scenes.length} scenes instead of ${sceneCount}.`);
  if (new Set(storyboard.scenes.map((scene) => scene.id)).size !== storyboard.scenes.length) problems.unshift("Two scenes have the same id.");
  return problems;
}
