"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ReviewChat } from "@/lib/review-chat";
import { Problem, send } from "@/lib/send";
import { clock } from "@/lib/video";
import { ChangeChat } from "./change-chat";
import { Button, buttonClass, Dialog } from "./ui";
import { VideoHeader } from "./video-header";

/** The finished video of the person, the chat that changes it, and its earlier versions. Posting is a later step. */
export function SavedReview({ accountId, videoId, versionId, title, scenes, seconds, chat, versions }: {
  accountId: string; videoId: string; versionId: string; title: string; scenes: { id: string; title: string; start: number }[]; seconds: number;
  chat: ReviewChat; versions: { id: string; number: number; summary?: string; when: string }[];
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
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (error) {
      setProblem(error instanceof Problem ? error.message : "Something went wrong. Please try again.");
      setAsking(false);
      setBusy(false);
    }
  }
  const edit = () => run(async () => {
    await send("POST", `/api/versions/${versionId}/copy`, {});
    router.push(`/videos/${videoId}/storyboard`);
  });
  function toChat() {
    setAsking(false);
    // The dialog gives the focus back to its button first.
    setTimeout(() => {
      const chat = document.getElementById("change-by-chat");
      chat?.scrollIntoView({ block: "center" });
      chat?.querySelector("input")?.focus();
    });
  }
  // The page then starts again with the other version.
  const restore = (id: string) => run(async () => {
    await send("POST", `/api/videos/${videoId}/undo`, { versionId: id });
    router.refresh();
  });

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

        <div className="mx-auto w-[min(100%,300px,42dvh)] shrink-0 max-lg:-order-2 lg:my-auto lg:w-[232px] xl:w-[min(340px,40dvh)]">
          <video ref={player} src={`${files}/video.mp4`} poster={`${files}/thumbnail.jpg`} controls playsInline preload="metadata" aria-label={title}
            onTimeUpdate={(event) => setSecond(event.currentTarget.currentTime)} onError={() => setBroken(true)}
            className="aspect-[9/16] w-full rounded-[10px] border border-line bg-field" />
          {broken && <p role="alert" className="mt-3 text-[13px] font-medium text-brand">The video could not be loaded. Load the page again.</p>}
          <a href={`${files}/video.mp4?download=true`} download className={buttonClass({ className: "mt-4 w-full" })}>Download</a>
        </div>

        {/* On a phone the chat comes right below the video, before the scenes. */}
        <aside className="lg:w-[290px] lg:shrink-0 lg:border-l lg:border-line lg:pl-6 xl:w-[310px] max-lg:-order-1">
          <ChangeChat key={`${chat.job?.id} ${chat.id} ${chat.suggestion?.id}`} accountId={accountId} videoId={videoId} versionId={versionId} seconds={seconds} chat={chat} />
          {versions.length > 1 && (
            <>
              <hr className="my-5 border-line" />
              <h3 className="mb-3 font-sans text-[13px] tracking-normal">Versions</h3>
              <ul className="flex flex-col gap-3 text-[13px]">
                {versions.map(({ id, number, summary, when }) => (
                  <li key={id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0 break-words">
                      <p className={id === versionId ? "" : "text-muted"}>Version {number}, {id === versionId ? "current" : when}</p>
                      {summary && <p className="text-muted">{summary}</p>}
                    </div>
                    {id !== versionId && <Button look="link" className="max-lg:-my-2.5" aria-label={`Restore version ${number}`} disabled={busy} onClick={() => restore(id)}>Restore</Button>}
                  </li>
                ))}
              </ul>
            </>
          )}
          <hr className="my-5 border-line" />
          <p className="text-[13px] text-muted">{scenes.length} {scenes.length === 1 ? "scene" : "scenes"}, {clock(seconds)}. With the Heart voice and captions.</p>
          {problem && <p role="alert" className="mt-4 text-[13px] font-medium text-brand">{problem}</p>}
          <Button look="plain" className="mt-4 lg:w-full" onClick={() => setAsking(true)}>Edit the storyboard</Button>
        </aside>
      </div>

      {asking && (
        <Dialog title="Edit the storyboard?" onClose={() => setAsking(false)} actions={
          <>
            <Button look="plain" small disabled={busy} onClick={edit}>{busy ? "One moment" : "Edit the storyboard"}</Button>
            <Button small onClick={toChat}>Change it by chat</Button>
          </>
        }>
          There you change the texts and scenes yourself and then make a new video. This one stays saved, and you can come back to it. To say in your own words what to change, use “Change it by chat” next to the video.
        </Dialog>
      )}
    </>
  );
}
