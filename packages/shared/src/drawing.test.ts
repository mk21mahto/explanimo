import { describe, expect, it } from "vitest";
import { exampleScenes } from "../../services/src/drawing-examples.ts";
import { estimateTiming } from "../../motion/src/timing.ts";
import { type DrawingScene, findCue, partCentre, type Part, sceneHints, sceneProblems, tidyScene } from "./drawing.ts";

const good = exampleScenes[0]!;
const change = (id: string, part: Partial<Part>): DrawingScene => ({ ...good, parts: good.parts.map((p) => (p.id === id ? { ...p, ...part } : p)) });

describe("drawing checks", () => {
  it("accepts the example scenes", () => {
    expect(exampleScenes.flatMap(sceneProblems)).toEqual([]);
  });

  it("finds a part that leaves the picture, also after a move", () => {
    expect(sceneProblems(change("trip", { at: [14, 2] })).join()).toContain('"trip" leaves the picture');
    const moves = good.moves.map((move) => (move.do === "move" ? { ...move, to: [20, 2] as [number, number] } : move));
    expect(sceneProblems({ ...good, moves }).join()).toContain('"coin" leaves the picture');
  });

  it("finds a label on top of a part, a wrong cue and an unknown part", () => {
    expect(sceneProblems(change("word", { at: [7.6, 7] })).join()).toContain("hard to read");
    expect(sceneProblems({ ...good, moves: [...good.moves, { part: "coin", do: "fade", when: "not said" }] }).join()).toContain("not in the narration");
    expect(sceneProblems({ ...good, moves: [...good.moves, { part: "ghost", do: "fade", when: "looks tiny" }] }).join()).toContain("does not exist");
  });

  it("finds a drawing that is too small or has too many parts", () => {
    const small = { ...good, parts: good.parts.map((p) => ({ ...p, size: 1, at: [6, 6] as [number, number] })) };
    expect(sceneProblems(small).join()).toContain("covers only");
    expect(sceneProblems({ ...good, parts: [...good.parts, ...good.parts.map((p) => ({ ...p, id: `${p.id}2` }))] }).join()).toContain("Use 3 to 8");
  });

  it("refuses movements that the picture cannot show", () => {
    const withMove = (part: string, action: "scatter" | "move" | "draw") => ({ ...good, moves: [...good.moves, { part, do: action, when: "looks tiny", to: [6, 1.2] as [number, number] }] });
    const line: Part = { id: "route", type: "path", at: [4, 4], to: [4, 5], color: "blue" };
    const withLine = { ...good, parts: [...good.parts, line] };
    expect(sceneProblems(withMove("word", "scatter")).join()).toContain('cannot do "scatter"');
    expect(sceneProblems({ ...withMove("route", "move"), parts: withLine.parts }).join()).toContain('cannot do "move"');
    expect(sceneProblems({ ...withMove("route", "draw"), parts: withLine.parts }).join()).not.toContain("cannot do");
  });

  it("finds a picture that does not do what the words say", () => {
    const early = { ...good, moves: [...good.moves, { part: "saver", do: "fade" as const, when: "Every coin" }] };
    expect(sceneProblems(early).join()).toContain("before anyone has seen it");
  });

  it("does not refuse particles that scatter early and fade later", () => {
    const [, sleep] = exampleScenes;
    const moves = sleep!.moves.map((move) => (move.do === "scatter" ? { ...move, when: "While you sleep" } : move));
    expect(sceneProblems({ ...sleep!, moves })).toEqual([]);
  });

  it("does not refuse a ring that marks the middle of a bigger part", () => {
    const scene: DrawingScene = {
      ...good, ground: "none", narration: "Deep inside the Earth lies a very hot core.",
      parts: [
        { id: "earth", type: "globe", at: [6, 6], size: 8, color: "blue" },
        { id: "core", type: "ring", at: [6, 6], size: 3, color: "orange", overlaps: ["earth"] },
        { id: "word", type: "label", at: [6, 1], color: "navy", text: "The core" },
      ],
      moves: [{ part: "earth", do: "highlight", when: "the Earth" }, { part: "core", do: "appear", when: "hot core" }, { part: "word", do: "appear", when: "core" }],
    };
    expect(sceneProblems(scene)).toEqual([]);
    expect(tidyScene(scene)).toEqual(scene);
  });

  const jarScene = (narration: string, fill: string): DrawingScene => ({
    ...good, narration,
    moves: [{ part: "jar", do: "fill", when: fill }, { part: "word", do: "highlight", when: fill }, { part: "coin", do: "highlight", when: fill }],
  });

  it("never refuses a full jar because of its words alone", () => {
    for (const scene of [jarScene("The jar fills, because many small drops add up.", "jar fills"), jarScene("The jar fills, so your wallet is never empty.", "jar fills")]) {
      expect(sceneProblems(scene)).toEqual([]);
      expect(tidyScene(scene)).toEqual(scene);
    }
    expect(sceneHints(jarScene("The jar fills. Then the money drops.", "jar fills")).join()).toContain("stays full");
    expect(sceneHints(jarScene("The jar fills, so your wallet is never empty.", "jar fills"))).toEqual([]);
  });

  it("empties a jar when the drawing shows the loss", () => {
    const scene: DrawingScene = {
      ...good, ground: "none",
      narration: "Being close to someone fills your cup with joy. When they leave, that supply drops like a sudden shock.",
      parts: [
        { id: "sad", type: "person", at: [2.2, 6], size: 5.5, color: "blue", pose: "slump" },
        { id: "cup", type: "jar", at: [6.5, 6.5], size: 5.5, color: "yellow" },
        { id: "joy", type: "icon", at: [6.5, 5.5], size: 1.8, color: "orange", icon: "smile", overlaps: ["cup"] },
        { id: "down", type: "arrow", at: [10.2, 3.5], to: [10.2, 6], color: "red" },
        { id: "word", type: "label", at: [9.5, 1.8], color: "navy", text: "Sudden drop" },
      ],
      moves: [
        { part: "cup", do: "fill", when: "fills your cup" },
        { part: "joy", do: "fade", when: "When they leave" },
        { part: "down", do: "draw", when: "supply drops" },
      ],
    };
    expect(sceneHints(scene)).toHaveLength(1);
    expect(tidyScene(scene).moves).toContainEqual({ part: "cup", do: "empty", when: "supply drops" });
    // Water that drops into the jar is no loss.
    const into = { ...scene, parts: scene.parts.map((part) => (part.id === "down" ? { ...part, at: [6.5, 1] as [number, number], to: [6.5, 3] as [number, number] } : part)) };
    expect(tidyScene(into).moves.some((move) => move.do === "empty")).toBe(false);
  });

  it("keeps a signal and its label above a person who moves away", () => {
    const scene: DrawingScene = {
      ...good, ground: "grass", narration: "Being left alone sets off an alarm.",
      parts: [
        { id: "p", type: "person", at: [3, 8], size: 5, color: "blue", standing: true },
        { id: "s", type: "signal", at: [3, 4.4], size: 2, color: "red" },
        { id: "l", type: "label", at: [3, 2.6], color: "navy", text: "Alarm" },
      ],
      moves: [{ part: "p", do: "move", to: [8, 8], when: "left alone" }, { part: "s", do: "appear", when: "an alarm" }],
    };
    const tidy = tidyScene(scene);
    expect(tidy.parts.find(({ id }) => id === "s")!.at[0]).toBeCloseTo(8);
    expect(tidy.moves.find(({ part }) => part === "l")?.to?.[0]).toBeCloseTo(8);
  });

  const walkAway = (extra: Part[], overlaps?: string[]): DrawingScene => ({
    ...good, ground: "grass", narration: "The alarm rings, so she walks away to a quiet place.",
    parts: [
      { id: "p", type: "person", at: [3, 8], size: 5, color: "blue", standing: true },
      { id: "s", type: "signal", at: [3, 4.2], size: 2, color: "red", ...(overlaps ? { overlaps } : {}) },
      { id: "l", type: "label", at: [4, 2.6], color: "navy", text: "Old tree" },
      ...extra,
    ],
    moves: [{ part: "s", do: "highlight", when: "alarm rings" }, { part: "p", do: "move", to: [9, 8], when: "walks away" }, { part: "l", do: "highlight", when: "quiet place" }],
  });

  it("leaves an alarm and a label behind when a person walks away from them", () => {
    const tree: Part = { id: "t", type: "tree", at: [6, 8], size: 5, color: "green", standing: true, overlaps: ["p"] };
    for (const scene of [walkAway([]), walkAway([tree])]) {
      const tidy = tidyScene(scene);
      expect(tidy.moves).toHaveLength(3);
      expect(tidy.parts.find(({ id }) => id === "s")!.at).toEqual([3, 4.2]);
    }
  });

  it("takes only its own label along when a signal belongs to the person", () => {
    const tree: Part = { id: "t", type: "tree", at: [6, 8], size: 7.4, color: "green", standing: true, overlaps: ["p", "s"] };
    const plant: Part = { id: "home", type: "plant", at: [0.9, 9], size: 1.6, color: "green", standing: true };
    const alone = tidyScene(walkAway([plant], ["p"])), withTree = tidyScene(walkAway([plant, tree], ["p"]));
    const movers = (scene: DrawingScene) => scene.moves.filter((move) => move.do === "move").map((move) => move.part).sort();
    expect(movers(alone)).toEqual(["l", "p", "s"]);
    expect(movers(withTree)).toEqual(["p", "s"]);
  });

  it("never makes a good scene worse, for example on high stairs", () => {
    const scene: DrawingScene = {
      ...good, ground: "grass", narration: "She climbs up, although her heart beats fast.",
      parts: [
        { id: "st", type: "stairs", at: [7.5, 8], size: 6, color: "grey", standing: true },
        { id: "p", type: "person", at: [2.5, 8], size: 5, color: "blue", standing: true },
        { id: "s", type: "signal", at: [2.5, 4], size: 2, color: "red", overlaps: ["p"] },
        { id: "l", type: "label", at: [2.5, 2], color: "navy", text: "Fast heart" },
      ],
      moves: [{ part: "p", do: "move", to: [9.5, 8], when: "climbs up" }, { part: "s", do: "highlight", when: "her heart" }, { part: "l", do: "highlight", when: "beats fast" }],
    };
    expect(sceneProblems(scene)).toEqual([]);
    expect(sceneProblems(tidyScene(scene))).toEqual([]);
  });

  it("leaves the colour of stairs that nobody climbs", () => {
    const stairs: Part = { id: "st", type: "stairs", at: [8, 8], size: 6, color: "blue", standing: true };
    const scene = (to: number): DrawingScene => ({
      ...good, ground: "grass", narration: "She looks at the long way up.",
      parts: [stairs, { id: "p", type: "person", at: [2, 8], size: 5, color: "blue", standing: true }, { id: "l", type: "label", at: [3, 2], color: "navy", text: "The way up" }],
      moves: [{ part: "p", do: "move", to: [to, 8], when: "looks" }, { part: "st", do: "highlight", when: "long way" }, { part: "l", do: "highlight", when: "way up" }],
    });
    expect(tidyScene(scene(3)).parts[0]!.color).toBe("blue");
    expect(tidyScene(scene(7)).parts[0]!.color).toBe("grey");
  });

  it("moves an arrow along with the heart it points at", () => {
    const scene: DrawingScene = {
      ...good,
      parts: [
        { id: "p", type: "person", at: [3, 8], size: 5.4, color: "blue", standing: true },
        { id: "h", type: "heart", at: [3, 5.8], size: 1.8, color: "red", overlaps: ["p"] },
        { id: "a", type: "arrow", at: [9, 3], to: [4, 5.6], color: "orange" },
      ],
    };
    const [, heart, arrow] = tidyScene(scene).parts;
    expect(arrow!.to![1] - heart!.at[1]).toBeCloseTo(-0.2);
    expect(arrow!.at).toEqual([9, 3]);
  });

  it("makes a ring fit, keeps the head free and gives stairs another colour", () => {
    const scene: DrawingScene = {
      ...good, ground: "grass", narration: "Step by step she climbs until the sun shines.",
      parts: [
        { id: "st", type: "stairs", at: [7.5, 8], size: 5, color: "navy", standing: true },
        { id: "p", type: "person", at: [3, 8], size: 4.5, color: "blue", standing: true },
        { id: "sun", type: "sun", at: [10, 2.6], size: 3, color: "yellow" },
        { id: "h", type: "heart", at: [3, 3], size: 1.8, color: "red" },
        { id: "r", type: "ring", at: [3, 3], size: 2.4, color: "orange", overlaps: ["h"] },
      ],
      moves: [{ part: "p", do: "move", to: [8.5, 8], when: "Step by step" }, { part: "h", do: "grow", by: 1.3, when: "she climbs" }, { part: "sun", do: "highlight", when: "the sun" }],
    };
    expect(sceneProblems(scene).join()).toContain("touches the head");
    const tidy = tidyScene(scene);
    expect(tidy.parts[0]!.color).toBe("grey");
    expect(sceneProblems(tidy)).toEqual([]);
  });

  it("repairs a covered label and a part just outside", () => {
    expect(sceneProblems(tidyScene(change("word", { at: [7.6, 7] })))).toEqual([]);
    expect(sceneProblems(tidyScene(change("trip", { at: [11.2, 2.2] })))).toEqual([]);
  });
});

it("lets a standing person climb the stairs", () => {
  const stairs: Part = { id: "s", type: "stairs", at: [6, 0], size: 4, color: "grey", standing: true };
  const person: Part = { id: "p", type: "person", at: [2, 0], size: 4, color: "blue", standing: true };
  const scene = { ground: "grass" as const, parts: [stairs, person] };
  expect(partCentre(person, scene)[1]).toBeCloseTo(8.4);
  expect(partCentre(person, scene, [7.8, 0])[1]).toBeCloseTo(8.4 - 3.2);
});

describe("cues", () => {
  it("finds words with other punctuation, but not half words", () => {
    expect(findCue("Well, it’s a new day.", "It's a new")).toBe(1);
    expect(findCue("The sunlight is here", "sun")).toBe(-1);
  });

  it("starts a movement with its first word, also after a dash", () => {
    const scene = { ...good, narration: "A well-known idea - it grows.", moves: [{ part: "coin", do: "grow" as const, when: "it grows" }] };
    const [timed] = estimateTiming({ title: "", scenes: [scene] });
    expect(timed!.cues[0]).toBe(timed!.words[4]!.start);
  });
});
