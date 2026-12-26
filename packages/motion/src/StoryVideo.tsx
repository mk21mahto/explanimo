import "@fontsource-variable/hanken-grotesk";
import type { Storyboard } from "@explanimo/shared/drawing";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DrawingPanel, palette, ramp } from "./DrawingScene.tsx";
import { estimateTiming, FPS, type SpokenWord, type TimedScene } from "./timing.ts";

const LEFT = 110;
const WIDTH = 850;

/** Splits the words into short lines and shows the one being spoken. */
const Captions = ({ words, t }: { words: SpokenWord[]; t: number }) => {
  const lines: SpokenWord[][] = [[]];
  const ends = (word?: SpokenWord) => !word || /[.?!,;:]$/.test(word.text);
  for (const [i, word] of words.entries()) {
    const line = lines.at(-1)!;
    line.push(word);
    // No line ends up with a single leftover word.
    if (ends(word) || (line.length >= 4 && !ends(words[i + 1]) && (line.length === 5 || ends(words[i + 2])))) lines.push([]);
  }
  const spoken = lines.filter((line) => line.length > 0);
  const line = spoken.findLast((candidate) => candidate[0]!.start <= t);
  if (!line) return null;
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 1340, textAlign: "center", fontSize: 52, fontWeight: 700, lineHeight: 1.45 }}>
      {line.map((word, i) => {
        const now = t >= word.start && t < (line[i + 1]?.start ?? word.end + 0.3);
        return <span key={i}><span style={{ padding: "4px 10px", margin: "0 -8px", borderRadius: 12, background: now ? "#1F5EFF" : undefined, color: now ? "#fff" : undefined }}>{word.text}</span>{" "}</span>;
      })}
    </div>
  );
};

/** The whole video. Without `timing` from the real voice, the times are guessed. */
export const StoryVideo = ({ storyboard, timing = estimateTiming(storyboard) }: { storyboard: Storyboard; timing?: TimedScene[] }) => {
  const t = useCurrentFrame() / FPS;
  const index = Math.max(0, timing.findIndex((scene) => t < scene.end));
  const scene = storyboard.scenes[index]!, time = timing[index]!;
  const p = ramp(t, time.start, 0.45);
  const first = index === 0;
  return (
    <AbsoluteFill style={{ background: "#F5F7FB", color: palette.navy, fontFamily: '"Hanken Grotesk Variable", sans-serif' }}>
      <div style={{ position: "absolute", left: LEFT, width: WIDTH, bottom: 1920 - 400, fontSize: first ? 76 : 60, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.02em", textWrap: "balance", opacity: p, transform: `translateY(${(1 - p) * 24}px)` }}>
        {first ? storyboard.title : scene.heading}
      </div>
      <div style={{ position: "absolute", left: LEFT, top: 440, opacity: ramp(t, time.start, 0.3) }}>
        <DrawingPanel scene={scene} cueTimes={time.cues} start={time.start} t={t} />
      </div>
      <Captions words={time.words} t={t} />
    </AbsoluteFill>
  );
};
