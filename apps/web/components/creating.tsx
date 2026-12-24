"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStudio, useVideo } from "@/lib/studio";
import { SceneFrame } from "./scene-frame";
import { Bar, Button, ButtonLink, Dot } from "./ui";
import { VideoHeader } from "./video-header";

/** Pretends to make one scene every two seconds. The real job replaces this in the Video step. */
export function Creating({ id, show }: { id: string; show?: string | string[] }) {
  const router = useRouter();
  const { update } = useStudio();
  const video = useVideo(id);
  const { scenes } = video;

  const [failed, setFailed] = useState(show === "failed" ? Math.min(4, scenes.length - 1) : undefined);
  const [done, setDone] = useState(show === "paused" ? 3 : 0);
  const waiting = show === "paused" || failed !== undefined;
  const finished = done >= scenes.length;

  useEffect(() => {
    if (waiting) return;
    const timer = setTimeout(() => {
      if (!finished) return setDone(done + 1);
      update(video.id, { status: "ready", when: "just now" });
      router.replace(`/videos/${video.id}/review`);
    }, finished ? 800 : 2000);
    return () => clearTimeout(timer);
    // `update` and `router` do not change what this timer does.
  }, [waiting, finished, done, video.id]);

  const count = failed === undefined ? done : scenes.length - 1;
  const current = scenes[Math.min(done, scenes.length - 1)];

  return (
    <>
      <VideoHeader video={{ ...video, status: "creating" }} step="Video" />
      <div className="m-auto flex w-full max-w-[664px] flex-col gap-8 py-6 sm:flex-row lg:gap-14 lg:py-10">
        {failed !== undefined
          ? <div className="grid aspect-[9/16] w-[160px] shrink-0 place-items-center self-center sm:w-[220px] sm:self-start rounded-[10px] border border-line bg-field text-muted">Scene {failed + 1} is missing</div>
          : current && <SceneFrame scene={current} className="w-[160px] shrink-0 self-center sm:w-[220px] sm:self-start" />}
        <div className="min-w-0 flex-1">
          <h2 className="text-[32px] lg:text-[42px] leading-[1.15]">{failed === undefined ? "Creating your video" : `Scene ${failed + 1} needs your help`}</h2>
          <p className="mt-2 text-muted">
            {failed === undefined ? "You can close this page. We keep working." : `We tried 3 times. Your other ${scenes.length - 1} scenes are finished and saved.`}
          </p>
          <p className="mb-2 mt-7 text-[13px]" aria-live="polite">{count} of {scenes.length} scenes{failed === undefined && " done"}</p>
          <Bar value={count / scenes.length} label="Scenes done" />
          <ol className="mt-7 border-t border-line">
            {scenes.map((scene, i) => {
              const state = i === failed ? "Could not be made" : failed !== undefined || i < done ? "Done" : i === done ? "Working" : "Waiting";
              const active = state === "Working" || state === "Could not be made";
              return (
                <li key={scene.id} className={`flex justify-between border-b border-line py-[7px] ${active ? "font-medium" : ""} ${state === "Waiting" ? "text-muted" : ""}`}>
                  {i + 1}. {scene.title}
                  <span className={`flex items-center gap-1.5 text-[13px] ${active ? "text-brand" : "text-muted"}`}>{active && <Dot />}{state}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-8 flex items-center gap-x-7 gap-y-2 max-lg:flex-wrap">
            {failed === undefined ? (
              <Button look="quiet" onClick={() => { update(video.id, { status: "storyboard" }); router.push(`/videos/${video.id}/storyboard`); }}>Cancel</Button>
            ) : (
              <>
                <Button onClick={() => { setDone(scenes.length - 1); setFailed(undefined); }}>Try again</Button>
                <ButtonLink look="quiet" href={`/videos/${video.id}/storyboard`}>Change this scene</ButtonLink>
                <Button look="quiet" onClick={() => { update(video.id, { scenes: scenes.toSpliced(failed, 1) }); setDone(scenes.length - 1); setFailed(undefined); }}>Remove this scene</Button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
