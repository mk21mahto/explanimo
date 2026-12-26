"use client";

import { Play } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import { DrawingPanel } from "@explanimo/motion/DrawingScene";
import { estimateTiming } from "@explanimo/motion/timing";
import type { VersionScene } from "@explanimo/shared/version-rules";
import { Button, Dialog } from "./ui";

const timingOf = (scene: VersionScene) => estimateTiming({ title: "", scenes: [scene] })[0]!;
const fit = "[&>svg]:block [&>svg]:h-auto [&>svg]:w-full";

/** A scene as it looks at its end. */
export const SceneStill = memo(function SceneStill({ scene, className = "" }: { scene: VersionScene; className?: string }) {
  const { cues, end } = timingOf(scene);
  return <div aria-hidden className={`${fit} ${className}`}><DrawingPanel scene={scene} cueTimes={cues} start={0} t={end} /></div>;
});

/** A small picture of a scene as it looks at its end. Pressing it plays the scene. */
export const ScenePicture = memo(function ScenePicture({ scene, number, onPlay }: { scene: VersionScene; number: number; onPlay: (id: string) => void }) {
  const { cues, end } = timingOf(scene);
  return (
    <button type="button" aria-label={`Play scene ${number}`} onClick={() => onPlay(scene.id)}
      className={`group relative size-[104px] shrink-0 self-start sm:size-[136px] max-sm:row-span-2 ${fit}`}>
      <DrawingPanel scene={scene} cueTimes={cues} start={0} t={end} />
      <span aria-hidden className="absolute bottom-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-white/90 text-ink shadow-sm group-hover:bg-white"><Play size={12} /></span>
    </button>
  );
});

/** Plays one scene without sound, with guessed timings. The real voice replaces them later. */
export function ScenePlayer({ scene, onNext, onClose }: { scene: VersionScene; onNext?: () => void; onClose: () => void }) {
  const { cues, end, words } = useMemo(() => timingOf(scene), [scene]);
  // Another id, because the small picture of the same scene is still on the page and drawings refer to their pieces by id.
  const playing = useMemo(() => ({ ...scene, id: `play-${scene.id}` }), [scene]);
  const [round, setRound] = useState(0);
  const [t, setT] = useState(0);

  useEffect(() => {
    let first: number | undefined, frame = requestAnimationFrame(function draw(now) {
      first ??= now;
      const second = Math.min(end, (now - first) / 1000);
      setT(second);
      if (second < end) frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [round, end, scene]);

  const spoken = words.findLastIndex(({ start }) => start <= t);
  return (
    <Dialog title={scene.heading || "Scene without text"} onClose={onClose} actions={
      <>
        <Button look="plain" small onClick={onClose}>Close</Button>
        <Button look="plain" small onClick={() => setRound(round + 1)}>Play again</Button>
        {onNext && <Button small onClick={onNext}>Next scene</Button>}
      </>
    }>
      <div className={`mx-auto max-w-[min(100%,48dvh)] ${fit}`}><DrawingPanel scene={playing} cueTimes={cues} start={0} t={t} /></div>
      <p className="mt-4 max-h-28 overflow-y-auto text-center text-base text-ink">
        {words.map(({ text }, i) => <span key={i}><span className={i === spoken && t < end ? "font-medium text-brand underline underline-offset-4" : ""}>{text}</span>{" "}</span>)}
      </p>
    </Dialog>
  );
}
