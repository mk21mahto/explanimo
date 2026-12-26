"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Problem, send } from "@/lib/send";
import { clock } from "@/lib/video";
import { Button, buttonClass, Dialog } from "./ui";
import { VideoHeader } from "./video-header";

/** The finished video of the person. Changes by chat and posting are later steps. */
export function SavedReview({ videoId, versionId, title, scenes, seconds }: {
  videoId: string; versionId: string; title: string; scenes: { id: string; title: string; start: number }[]; seconds: number;
}) {
  const router = useRouter();
  const player = useRef<HTMLVideoElement>(null);
  const [second, setSecond] = useState(0);
  const [broken, setBroken] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // A little early, because a jump to the start of a scene can land just before it.
  const index = Math.max(0, scenes.findLastIndex(({ start }) => start <= second + 0.05));
  const files = `/api/versions/${versionId}/files`;

  function jump(start: number) {
    if (!player.current) return;
    player.current.currentTime = start;
    setSecond(start);
  }
  async function edit() {
    setBusy(true);
    setProblem("");
    try {
      await send("POST", `/api/versions/${versionId}/copy`, {});
      router.push(`/videos/${videoId}/storyboard`);
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
      setAsking(false);
      setBusy(false);
    }
  }

  return (
    <>
      <VideoHeader title={title} step="Video" />
      <div className="mt-6 flex flex-1 flex-col gap-8 lg:mt-10 lg:flex-row lg:max-xl:gap-6">
        <div className="shrink-0 text-[13px] lg:w-[150px] xl:w-[207px]">
          <h2 className="mb-4 font-sans tracking-normal text-muted">Scenes</h2>
          <ol className="flex flex-col gap-1">
            {scenes.map((scene, i) => (
              <li key={scene.id}>
                <button type="button" aria-current={i === index ? "true" : undefined} onClick={() => jump(scene.start)}
                  className={`flex w-full justify-between gap-2 rounded-md border-l-2 px-3 py-2.5 text-left lg:py-[5px] ${i === index ? "border-brand bg-field font-medium" : "border-transparent text-muted hover:bg-field"}`}>
                  <span className="truncate">{i + 1}. {scene.title}</span>{clock(scene.start)}
                </button>
              </li>
            ))}
          </ol>
        </div>

        <div className="mx-auto w-[min(100%,300px,42dvh)] shrink-0 max-lg:order-first lg:my-auto lg:w-[232px] xl:w-[min(340px,40dvh)]">
          <video ref={player} src={`${files}/video.mp4`} poster={`${files}/thumbnail.jpg`} controls playsInline preload="metadata" aria-label={title}
            onTimeUpdate={(event) => setSecond(event.currentTarget.currentTime)} onError={() => setBroken(true)}
            className="aspect-[9/16] w-full rounded-[10px] border border-line bg-field" />
          {broken && <p role="alert" className="mt-3 text-[13px] font-medium text-brand">The video could not be loaded. Load the page again.</p>}
          <a href={`${files}/video.mp4?download=true`} download className={buttonClass({ className: "mt-4 w-full" })}>Download</a>
        </div>

        <aside className="lg:w-[264px] lg:shrink-0 lg:border-l lg:border-line lg:pl-7 xl:w-[276px] max-lg:border-t max-lg:border-line max-lg:pt-6">
          <h2 className="mb-2 text-base">Your video is ready</h2>
          <p className="text-[13px] text-muted">{scenes.length} {scenes.length === 1 ? "scene" : "scenes"}, {clock(seconds)}. With the Heart voice and captions.</p>
          <p className="mt-4 text-[13px] text-muted">Changing it by chat and posting come in the next steps.</p>
          {problem && <p role="alert" className="mt-4 text-[13px] font-medium text-brand">{problem}</p>}
          <Button look="plain" className="mt-6 lg:w-full" onClick={() => setAsking(true)}>Edit the storyboard</Button>
        </aside>
      </div>

      {asking && (
        <Dialog title="Edit the storyboard?" onClose={() => setAsking(false)} actions={
          <>
            <Button look="plain" small onClick={() => setAsking(false)}>Keep this video</Button>
            <Button small disabled={busy} onClick={edit}>{busy ? "One moment" : "Edit"}</Button>
          </>
        }>
          You then make a new video from the changed storyboard. This one stays saved, but you cannot open it in the app until earlier versions are built.
        </Dialog>
      )}
    </>
  );
}
