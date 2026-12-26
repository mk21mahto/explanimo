import { ApiError, type Content } from "@google/genai";
import {
  actions, backgrounds, colors, GRID, GROUND_Y, grounds, iconNames, partShapes, poses, storyboardHints, storyboardProblems, storyboardSchema, tidyScene, type Storyboard,
} from "@explanimo/shared/drawing";
import { exampleScenes } from "./drawing-examples.ts";
import { z } from "zod";
import { askGemini, geminiModels, type Usage } from "./gemini.ts";

export const drawingInstructions = `You plan the drawings for short, vertical explainer videos in a clean, minimal, flat style.
For each scene you write the narration and one drawing. The drawing is made only from ready-made animated parts that you place on a grid. Each movement starts when a phrase of the narration is spoken.

THE GRID
- The picture is a square of ${GRID} by ${GRID} units. [0, 0] is the top left corner, and y grows downwards.
- "at" is the CENTRE of a part. "size" is its longest side in units.
- Everything must stay between 0.3 and ${GRID - 0.3}, also after a move or after growing.
- If "ground" is grass or floor, the ground line is at y = ${GROUND_Y} and fills everything below it. Give people, trees, houses, mountains and cities "standing": true. Their bottom then sits on the ground line and their y is ignored.
- Never put a label below y = 10 when there is a ground.

PARTS (width x height when size is 1)
${Object.entries(partShapes).map(([name, [w, h]]) => `- ${name} (${w} x ${h})`).join("\n")}
- person: a simple figure. Poses: ${poses.join(", ")}. "reach" stretches one arm forward. "slump" is sad or tired. The chest is 0.06 times the size above the centre, and the head 0.38 times. A person whose pose is "walk" swings the legs during a move.
- head: a large head seen from the side. A brain, heart, icon or gear of about 0.4 times its size fits inside, about 0.12 times its size above its centre.
- jar: an open container. The move "fill" fills it from the bottom, and "empty" drains it again.
- stairs: rise from left to right in 4 steps. With a ground, a standing person who moves to an x on standing stairs climbs them. bars: 4 rising columns.
- signal: rings that keep spreading from a point, for pain, sound, attention or radio.
- ring: a circle for grouping things or showing an area.
- particles: a loose group of dots.
- icon: a small picture on a round plate. Names: ${iconNames.join(", ")}.
- bubble: a speech or thought bubble with one icon or at most 12 letters.
- arrow, path (a dotted, curved route) and line go from "at" to "to" and have no size.
- label: text of at most 22 letters. Its width is about 0.33 units per letter and its height is 0.8.
Colours: ${colors.join(", ")}. Backgrounds: ${backgrounds.join(", ")} (night is dark navy). Grounds: ${grounds.join(", ")}.

MOVEMENTS: ${actions.join(", ")}
- A part without "appear" or "draw" is there from the start. "draw" suits arrow, path and line.
- arrow, path and line can only appear, draw and fade. A label can only appear, draw, move, highlight and fade.
- "split" cracks a part in two. "scatter" bursts it into dots, and only particles stay visible afterwards. "fill" fills a pale part with its colour, and "empty" takes the colour away. "highlight" is a short pulse. "fade" removes a part.
- "when" is copied exactly from the narration of the same scene: 1 to 4 words that occur once.

WHAT MAKES A GOOD DRAWING
- It shows the idea itself: a small situation, a cause and its effect, a contrast or a change. Someone who sees it without sound should get the point. Do not just line up icons.
- One main thing is big, from 5 to 8 units. The others support it. The drawing fills at least 8 by 7 units and leaves no large empty half.
- People are 4 to 7 units tall when they matter. Two or more people show a relation: facing each other, together or apart.
- To show less of something, let it grow by 0.5 or fade. To show more, grow by 1.5. An arrow stands beside a part or between two parts, never across one.
- Things inside a ring, head or jar have the same centre as it, or lie well inside its box.
- 4 to 7 parts, with 1 to 3 short labels in empty places, never on top of another part.
- Parts that touch or cover each other on purpose name each other in "overlaps", for example a brain in a head. Later parts are drawn on top of earlier ones.
- The picture changes while the narrator speaks: 3 to 6 movements spread over the narration, and at least one of them is more than "appear".
- The picture does what the words say, at the moment they are said. If something drops or runs out, it empties or shrinks. If the narrator clears something away, it is there until those words. If someone takes a step, they move.
- An arrow ends beside the exact thing its words name. A signal or bubble that belongs to a person stands above that person. When the person moves, give it the same movement, or let it appear above the new place.
- A ring is bigger than what is inside it, also after that has grown. Nothing touches a person's head by accident.
- A person has another colour than the stairs or the things behind them.
- Each scene looks different from the one before: another main part, layout or background.
- Colours have a meaning that stays the same through the whole video. The same person wears the same colour in every scene.

WORDS
- The narration is plain, warm and spoken, with 14 to 24 words in each scene. Use words a 12-year-old knows, and no names of brain regions or chemicals unless they are explained.
- The first scene opens with a hook. The last scene leaves one clear thought.
- State only well established facts. Say "can" or "often" where something is not certain, and promise nothing. Do not overstate: avoid "exact same", "always" and "literally".
- "title" is the question or topic of the video, at most 45 letters. "heading" has at most 26 letters. Both use sentence case.

TWO GOOD SCENES FROM OTHER VIDEOS
Learn from how they fill the square and tell a small story. Do not copy them.
${exampleScenes.map((scene) => JSON.stringify(scene)).join("\n")}`;

/** Says why an answer could not be read at all, or nothing when the error has another cause. */
export function brokenAnswer(error: unknown): string | undefined {
  if (error instanceof SyntaxError) return "The answer was not complete, valid JSON.";
  if (error instanceof z.ZodError)
    return `The answer did not have the right shape: ${error.issues.slice(0, 10).map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}.`;
  return undefined;
}

export type DrawingResult = {
  storyboard: Storyboard;
  model: string;
  /** The answers that came back. One that could not be read has no usage. */
  attempts: { model: string; problems: string[]; usage?: Usage }[];
  /** All requests that were sent, failed ones too. */
  requests: number;
  passed: boolean;
};

/** The free plan allows few requests a day, and failed ones seem to count too. */
const MAX_REQUESTS = 5;
const MAX_ANSWERS = 3;

/**
 * Gemini plans the scenes. A plan that cannot be read or fails the checks goes back with the reasons, up to 3 answers.
 * Every request counts, failed ones too, and there are never more than 5. An overloaded model gets one more try.
 */
export async function writeDrawings(options: {
  apiKey: string;
  topic: string;
  scenes: number;
  models?: string[];
  /** Milliseconds before an overloaded model is tried again. */
  retryWait?: number;
  /** Asked before every request. It throws when nobody waits for the answer any more. */
  beforeRequest?: () => Promise<void>;
  log?: (text: string) => void;
}): Promise<DrawingResult> {
  const contents: Content[] = [{ role: "user", parts: [{ text: `Topic: ${options.topic}\nWrite exactly ${options.scenes} scenes.` }] }];
  const attempts: DrawingResult["attempts"] = [];
  const failures = new Map<string, number>();
  let models = options.models ?? geminiModels;
  let best: { storyboard: Storyboard; model: string; count: number } | undefined;
  let requests = 0;
  let last: unknown = new Error("There is no Gemini model to ask.");

  while (requests < MAX_REQUESTS && attempts.length < MAX_ANSWERS) {
    const model = models[0];
    if (!model) break;
    if (failures.has(model)) await new Promise((resolve) => setTimeout(resolve, options.retryWait ?? 5000));
    await options.beforeRequest?.();
    requests++;
    let busy: string | undefined;
    try {
      // One model and one try, so that every request is counted here.
      const answer = await askGemini({
        apiKey: options.apiKey,
        instructions: drawingInstructions,
        contents,
        schema: storyboardSchema,
        models: [model],
        tries: 1,
        onBusy: (_, reason) => (busy = reason),
      });
      failures.delete(model);
      const storyboard = { ...answer.value, scenes: answer.value.scenes.map(tidyScene) };
      const problems = storyboardProblems(storyboard, options.scenes);
      attempts.push({ model, problems, usage: answer.usage });
      options.log?.(`request ${requests}, ${model}: ${problems.length} problems`);
      if (!best || problems.length < best.count) best = { storyboard, model, count: problems.length };
      if (problems.length === 0) break;
      // Hints never cause a new request, but they come along with one.
      const reasons = [...problems, ...storyboardHints(storyboard).map((hint) => `Please check: ${hint}`)];
      contents.push(
        { role: "model", parts: [{ text: answer.text }] },
        { role: "user", parts: [{ text: `The checks found these problems. Return the whole corrected storyboard, and keep what was fine.\n- ${reasons.join("\n- ")}` }] },
      );
    } catch (error) {
      last = error;
      const broken = brokenAnswer(error);
      if (busy) {
        options.log?.(`request ${requests}, ${model}: failed (${busy})`);
        const failed = (failures.get(model) ?? 0) + 1;
        failures.set(model, failed);
        // A used-up model stays used up today. An overloaded one gets one more try, and is then left alone.
        // One that stayed silent for a minute is not asked again while there is another model.
        const silent = !(error instanceof ApiError) && models.length > 1;
        if (failed > 1 || silent || (error instanceof ApiError && error.status === 429)) models = models.slice(1);
      } else if (broken) {
        attempts.push({ model, problems: [broken] });
        options.log?.(`request ${requests}, ${model}: the answer could not be read`);
        // The broken answer itself is not kept, so the reason joins the last request.
        const message = contents.at(-1)!;
        contents[contents.length - 1] = { ...message, parts: [...(message.parts ?? []), { text: `Your last answer could not be used. ${broken} Return the whole storyboard again.` }] };
      } else {
        // Anything else, such as a wrong key, does not get better by asking again.
        options.log?.(`request ${requests}, ${model}: stopped (${error instanceof Error ? error.message.slice(0, 120) : "unknown error"})`);
        break;
      }
    }
  }
  // A plan with small problems is worth more than none.
  if (!best) throw last;
  return { storyboard: best.storyboard, model: best.model, attempts, requests, passed: best.count === 0 };
}
