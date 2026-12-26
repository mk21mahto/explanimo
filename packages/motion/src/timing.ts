import type { Storyboard } from "@explanimo/shared/drawing";
import { findCue, plainWords } from "@explanimo/shared/drawing";

export const FPS = 30;
export type SpokenWord = { text: string; start: number; end: number };
export type TimedScene = { start: number; end: number; words: SpokenWord[]; cues: number[] };

const SECONDS_PER_WORD = 0.36;
const PAUSE_AFTER_SENTENCE = 0.4;
const PAUSE_AFTER_COMMA = 0.18;
const LEAD_IN = 0.5;
const HOLD = 1.2;

/** Guesses when each word is heard. The real voice replaces this later. */
export function estimateTiming(storyboard: Storyboard): TimedScene[] {
  let clock = 0;
  return storyboard.scenes.map((scene) => {
    const start = clock;
    clock += LEAD_IN;
    const words: SpokenWord[] = [];
    const plainStarts: number[] = [];
    for (const text of scene.narration.split(/\s+/).filter(Boolean)) {
      const word = { text, start: clock, end: clock + SECONDS_PER_WORD };
      words.push(word);
      // "well-known" is one written word but two plain ones. A lone dash is none.
      for (const _ of plainWords(text)) plainStarts.push(word.start);
      clock = word.end + (/[.?!]["”]?$/.test(text) ? PAUSE_AFTER_SENTENCE : /[,;:]$/.test(text) ? PAUSE_AFTER_COMMA : 0);
    }
    const cues = scene.moves.map((move) => plainStarts[findCue(scene.narration, move.when)] ?? start);
    clock += HOLD;
    return { start, end: clock, words, cues };
  });
}

export const totalFrames = (scenes: TimedScene[]) => Math.ceil((scenes.at(-1)?.end ?? 1) * FPS);
