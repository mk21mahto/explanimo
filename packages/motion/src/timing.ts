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

/** When each movement starts: at the word its cue names. Without words it starts with the scene. */
function cueTimes({ narration, moves }: Storyboard["scenes"][number], words: SpokenWord[], start: number) {
  // "well-known" is one written word but two plain ones. A lone dash is none.
  const starts = words.flatMap((word) => plainWords(word.text).map(() => word.start));
  return moves.map((move) => starts[findCue(narration, move.when)] ?? start);
}

/** The voice of one scene. The times of the words count from the start of its sound. */
export type SceneVoice = { seconds: number; words: SpokenWord[] };

const FIRST_LEAD = 0.25;
const LEAD = 0.2;
const TAIL = 0.25;
/** The last movement needs this long before the picture changes. */
const LAST_MOVE = 1.1;
const END_HOLD = 1.2;
const SILENT_SCENE = 3;
const toFrame = (seconds: number) => Math.ceil(seconds * FPS - 1e-6) / FPS;

/** Places every scene, word and movement by the real voice. `voiceStart` is where the sound of a scene begins. */
export function voiceTiming(storyboard: Storyboard, voices: (SceneVoice | undefined)[]): (TimedScene & { voiceStart: number })[] {
  let clock = 0;
  return storyboard.scenes.map((scene, i) => {
    const start = clock, voice = voices[i];
    const voiceStart = toFrame(start + (i === 0 ? FIRST_LEAD : LEAD));
    const words = (voice?.words ?? []).map(({ text, start, end }) => ({ text, start: voiceStart + start, end: voiceStart + end }));
    const cues = cueTimes(scene, words, start);
    const spoken = voice ? voiceStart + voice.seconds + TAIL : start + SILENT_SCENE;
    const last = i === storyboard.scenes.length - 1 ? END_HOLD : 0;
    clock = toFrame(Math.max(spoken, ...cues.map((cue) => cue + LAST_MOVE)) + last);
    return { start, end: clock, words, cues, voiceStart };
  });
}

/** Guesses when each word is heard, for previews before the voice exists. */
export function estimateTiming(storyboard: Storyboard): TimedScene[] {
  let clock = 0;
  return storyboard.scenes.map((scene) => {
    const start = clock;
    clock += LEAD_IN;
    const words: SpokenWord[] = [];
    for (const text of scene.narration.split(/\s+/).filter(Boolean)) {
      const word = { text, start: clock, end: clock + SECONDS_PER_WORD };
      words.push(word);
      clock = word.end + (/[.?!]["”]?$/.test(text) ? PAUSE_AFTER_SENTENCE : /[,;:]$/.test(text) ? PAUSE_AFTER_COMMA : 0);
    }
    const cues = cueTimes(scene, words, start);
    clock += HOLD;
    return { start, end: clock, words, cues };
  });
}

export const totalFrames = (scenes: TimedScene[]) => Math.ceil((scenes.at(-1)?.end ?? 1) * FPS);
